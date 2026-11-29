import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { getSessionUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { DEFAULT_TZ, todayISO } from "@/lib/dates";
import { getAIProvider } from "@/lib/ai";
import type { AIEvent, ChatMessage } from "@/lib/ai/types";
import type { Json } from "@/types/database";
import { buildAssistantTools } from "@/features/assistant/tools";
import { ASSISTANT_SYSTEM, assistantContext } from "@/features/assistant/prompt";
import { AI_HOURLY_LIMIT, AI_MAX_MESSAGE } from "@/features/assistant/limits";

export const maxDuration = 300;

const Body = z.object({
  conversationId: z.uuid().nullable().optional(),
  clientId: z.uuid(),
  message: z.string().trim().min(1).max(AI_MAX_MESSAGE),
});

const HISTORY_LIMIT = 24;

export async function POST(request: NextRequest) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  const parsed = Body.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "invalid" }, { status: 400 });
  const { clientId, message } = parsed.data;

  const provider = getAIProvider();
  if (!provider) return NextResponse.json({ error: "not_configured" }, { status: 503 });

  const supabase = await createClient();

  const { data: used } = await supabase.rpc("ai_usage_last_hour");
  if ((used ?? 0) >= AI_HOURLY_LIMIT) return NextResponse.json({ error: "rate_limited", limit: AI_HOURLY_LIMIT }, { status: 429 });

  // Conversation: reuse (RLS guarantees ownership) or create.
  let conversationId = parsed.data.conversationId ?? null;
  if (conversationId) {
    const { data } = await supabase.from("ai_conversations").select("id").eq("id", conversationId).maybeSingle();
    if (!data) return NextResponse.json({ error: "not_found" }, { status: 404 });
  } else {
    const { data, error } = await supabase
      .from("ai_conversations")
      .insert({ title: message.slice(0, 80) })
      .select("id")
      .single();
    if (error || !data) return NextResponse.json({ error: "db" }, { status: 500 });
    conversationId = data.id;
  }

  const { error: insErr } = await supabase
    .from("ai_messages")
    .insert({ conversation_id: conversationId, role: "user", content: message, client_id: clientId });
  if (insErr) {
    if (insErr.code === "23505") return NextResponse.json({ error: "duplicate" }, { status: 409 });
    return NextResponse.json({ error: "db" }, { status: 500 });
  }

  const [{ data: rows }, { data: profile }] = await Promise.all([
    supabase
      .from("ai_messages")
      .select("role, content")
      .eq("conversation_id", conversationId)
      .in("role", ["user", "assistant"])
      .order("created_at", { ascending: false })
      .limit(HISTORY_LIMIT),
    supabase.from("profiles").select("display_name, timezone, currency, show_business").eq("user_id", user.id).maybeSingle(),
  ]);
  const history = toHistory((rows ?? []).reverse() as ChatMessage[]);

  const timezone = profile?.timezone ?? DEFAULT_TZ;
  const today = todayISO(timezone);
  const weekday = new Intl.DateTimeFormat("es-ES", { weekday: "long", timeZone: "UTC" }).format(new Date(`${today}T12:00:00Z`));
  const business = profile?.show_business ?? false;
  const context = assistantContext({ today, weekday, timezone, currency: profile?.currency ?? "EUR", name: profile?.display_name ?? null, business });
  const tools = buildAssistantTools(supabase, today, { business });

  const encoder = new TextEncoder();
  const convId = conversationId;
  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      let closed = false;
      const send = (e: AIEvent | { type: "meta"; conversationId: string }) => {
        if (closed) return;
        try {
          controller.enqueue(encoder.encode(`data: ${JSON.stringify(e)}\n\n`));
        } catch {
          closed = true;
        }
      };
      send({ type: "meta", conversationId: convId });

      let text = "";
      try {
        const result = await provider.run({
          system: ASSISTANT_SYSTEM,
          context,
          history,
          tools,
          signal: request.signal,
          onEvent: (e) => {
            if (e.type === "text") text += e.delta;
            send(e);
          },
        });
        let final = result.text.trim();
        if (result.stop === "refusal") final ||= "No puedo ayudarte con esa petición.";
        if (result.stop === "max_tokens") final += "\n\n_(Respuesta cortada por longitud.)_";
        if (result.stop === "tool_limit") final += "\n\n_(He alcanzado el límite de consultas para una respuesta; prueba a concretar más la pregunta.)_";
        if (!final) final = "No he podido generar una respuesta.";
        await supabase.from("ai_messages").insert({
          conversation_id: convId,
          role: "assistant",
          content: final,
          provider: provider.id,
          model: result.model,
          tool_data: { tools: result.toolCalls, stop: result.stop, usage: result.usage } as unknown as Json,
        });
        await supabase.from("ai_conversations").update({ updated_at: new Date().toISOString() }).eq("id", convId);
        send({ type: "done", text: final });
      } catch (err) {
        const aborted = request.signal.aborted;
        console.error("[assistant]", aborted ? "aborted" : err);
        if (text.trim()) {
          await supabase.from("ai_messages").insert({
            conversation_id: convId,
            role: "assistant",
            content: `${text.trim()}\n\n_(Respuesta interrumpida.)_`,
            provider: provider.id,
            model: provider.model,
            tool_data: { stop: aborted ? "aborted" : "error" },
          });
        }
        send({ type: "error", message: errorMessage(err) });
      } finally {
        closed = true;
        try {
          controller.close();
        } catch {}
      }
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "private, no-store, no-transform",
      "X-Accel-Buffering": "no",
    },
  });
}

/** Messages API needs alternating roles starting with the user; merge any repeats (e.g. after a failed reply). */
function toHistory(rows: ChatMessage[]): ChatMessage[] {
  const out: ChatMessage[] = [];
  for (const r of rows) {
    if (out.length === 0 && r.role !== "user") continue;
    const last = out[out.length - 1];
    if (last && last.role === r.role) last.content += `\n\n${r.content}`;
    else out.push({ role: r.role, content: r.content });
  }
  return out;
}

function errorMessage(err: unknown): string {
  const status = (err as { status?: number })?.status;
  if (status === 401 || status === 403) return "La clave del proveedor de IA no es válida. Revisa ANTHROPIC_API_KEY.";
  if (status === 429) return "El proveedor de IA está limitando las peticiones. Inténtalo en un momento.";
  if (status === 529 || status === 503) return "El proveedor de IA está saturado. Inténtalo en un momento.";
  return "No se pudo completar la respuesta. Inténtalo de nuevo.";
}
