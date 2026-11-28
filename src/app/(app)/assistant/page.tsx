import type { Metadata } from "next";
import Link from "next/link";
import { History, KeyRound, Plus } from "lucide-react";
import { PageHeader } from "@/components/layout/page-header";
import { Card } from "@/components/ui/card";
import { buttonClass } from "@/components/ui/button";
import { AssistantChat, type UIMessage } from "@/features/assistant/chat";
import { getUserContext } from "@/features/profile/queries";
import { aiConfigured } from "@/lib/ai";

export const metadata: Metadata = { title: "Asistente" };

export default async function AssistantPage({ searchParams }: PageProps<"/assistant">) {
  const { supabase } = await getUserContext();
  const sp = await searchParams;
  const c = typeof sp.c === "string" && /^[0-9a-f-]{36}$/i.test(sp.c) ? sp.c : null;

  let conversationId: string | null = null;
  let title: string | null = null;
  let messages: UIMessage[] = [];
  if (c) {
    const { data: conv } = await supabase.from("ai_conversations").select("id, title").eq("id", c).maybeSingle();
    if (conv) {
      conversationId = conv.id;
      title = conv.title;
      const { data } = await supabase
        .from("ai_messages")
        .select("id, role, content")
        .eq("conversation_id", conv.id)
        .in("role", ["user", "assistant"])
        .order("created_at")
        .limit(200);
      messages = (data ?? []) as UIMessage[];
    }
  }

  const configured = aiConfigured();

  return (
    <>
      <PageHeader eyebrow={title ? "Asistente" : "VASYZZ LS"} title={title ?? "Asistente"}>
        <div className="mt-3 flex gap-2">
          <Link href="/assistant" className={buttonClass("secondary", "sm")}><Plus className="size-4" aria-hidden />Nueva</Link>
          <Link href="/assistant/history" className={buttonClass("ghost", "sm")}><History className="size-4" aria-hidden />Historial</Link>
        </div>
      </PageHeader>
      {configured ? (
        <AssistantChat key={conversationId ?? "new"} conversationId={conversationId} initialMessages={messages} />
      ) : (
        <Card>
          <div className="flex items-start gap-3">
            <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-card-hi text-silver"><KeyRound className="size-5" aria-hidden /></span>
            <div className="text-sm text-silver">
              <p className="text-[15px] font-semibold text-fg">Asistente sin configurar</p>
              <p className="mt-1">Para activarlo hace falta una clave de API del proveedor de IA guardada en el servidor (nunca en el navegador):</p>
              <ol className="mt-2 list-decimal space-y-1 pl-5">
                <li>Crea una clave en console.anthropic.com → API Keys.</li>
                <li>En Vercel → Settings → Environment Variables añade <code className="text-fg">ANTHROPIC_API_KEY</code>.</li>
                <li>Vuelve a desplegar.</li>
              </ol>
              {messages.length > 0 && <p className="mt-2">Tus conversaciones anteriores siguen guardadas en el historial.</p>}
            </div>
          </div>
        </Card>
      )}
    </>
  );
}
