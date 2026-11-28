"use client";

import { useEffect, useRef, useState } from "react";
import { ArrowUp, Database, Loader2, Square } from "lucide-react";
import { cn } from "@/lib/cn";
import { uuid } from "@/lib/uuid";
import { Markdown } from "./markdown";
import { AI_MAX_MESSAGE } from "./limits";

export type UIMessage = { id: string; role: "user" | "assistant"; content: string; error?: boolean };

const SUGGESTIONS = [
  "¿Cuánta proteína me falta hoy?",
  "Resume mi semana",
  "¿Cómo va VSA Trends este mes? Facturación y beneficio",
  "¿Cómo ha evolucionado mi peso este mes?",
  "¿En qué estoy gastando más este mes?",
  "¿Qué hábitos estoy cumpliendo peor?",
];

export function AssistantChat({ conversationId: initialId, initialMessages }: { conversationId: string | null; initialMessages: UIMessage[] }) {
  const [conversationId, setConversationId] = useState(initialId);
  const [messages, setMessages] = useState<UIMessage[]>(initialMessages);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const endRef = useRef<HTMLDivElement>(null);
  const taRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ block: "end" });
  }, [messages, status]);

  useEffect(() => () => abortRef.current?.abort(), []);

  function patchLast(fn: (m: UIMessage) => UIMessage) {
    setMessages((ms) => {
      const copy = ms.slice();
      copy[copy.length - 1] = fn(copy[copy.length - 1]);
      return copy;
    });
  }

  async function send(text: string) {
    const message = text.trim();
    if (!message || busy) return;
    setInput("");
    if (taRef.current) taRef.current.style.height = "";
    setBusy(true);
    setStatus("Pensando…");
    setMessages((ms) => [...ms, { id: uuid(), role: "user", content: message }, { id: uuid(), role: "assistant", content: "" }]);
    const ctrl = new AbortController();
    abortRef.current = ctrl;

    try {
      const res = await fetch("/api/assistant", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ conversationId, clientId: uuid(), message }),
        signal: ctrl.signal,
      });
      if (!res.ok || !res.body) {
        const err = (await res.json().catch(() => ({}))) as { error?: string; limit?: number };
        throw new Error(
          err.error === "rate_limited" ? `Has alcanzado el límite de ${err.limit} mensajes por hora. Inténtalo más tarde.`
          : err.error === "not_configured" ? "El asistente no está configurado (falta la clave del proveedor de IA)."
          : err.error === "unauthorized" ? "Tu sesión ha caducado. Vuelve a iniciar sesión."
          : "No se pudo enviar el mensaje.",
        );
      }
      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buf = "";
      for (;;) {
        const { value, done } = await reader.read();
        if (done) break;
        buf += decoder.decode(value, { stream: true });
        let idx;
        while ((idx = buf.indexOf("\n\n")) >= 0) {
          const chunk = buf.slice(0, idx);
          buf = buf.slice(idx + 2);
          if (!chunk.startsWith("data: ")) continue;
          const e = JSON.parse(chunk.slice(6)) as
            | { type: "meta"; conversationId: string }
            | { type: "text"; delta: string }
            | { type: "tool"; label: string }
            | { type: "done"; text: string }
            | { type: "error"; message: string };
          if (e.type === "meta") {
            if (!conversationId) {
              setConversationId(e.conversationId);
              window.history.replaceState(null, "", `/assistant?c=${e.conversationId}`);
            }
          } else if (e.type === "text") {
            setStatus(null);
            patchLast((m) => ({ ...m, content: m.content + e.delta }));
          } else if (e.type === "tool") {
            setStatus(`${e.label}…`);
          } else if (e.type === "done") {
            patchLast((m) => ({ ...m, content: e.text }));
          } else if (e.type === "error") {
            patchLast((m) => ({ ...m, content: m.content ? `${m.content}\n\n_${e.message}_` : e.message, error: !m.content }));
          }
        }
      }
    } catch (err) {
      const aborted = ctrl.signal.aborted;
      patchLast((m) => ({
        ...m,
        content: aborted ? (m.content ? `${m.content}\n\n_(Detenido.)_` : "_(Detenido.)_") : (err as Error).message || "Error de conexión.",
        error: !aborted,
      }));
    } finally {
      setBusy(false);
      setStatus(null);
      abortRef.current = null;
    }
  }

  return (
    <div className="flex flex-col gap-3 pb-24">
      {messages.length === 0 && (
        <div className="rounded-[var(--radius-card)] border border-line bg-card p-4">
          <p className="text-[15px] text-silver">Pregúntame sobre tus registros. Consulto tus datos reales en cada respuesta y te digo cuándo no hay datos suficientes.</p>
          <div className="mt-3 flex flex-wrap gap-2">
            {SUGGESTIONS.map((s) => (
              <button key={s} type="button" onClick={() => send(s)} className="min-h-11 rounded-2xl border border-line bg-card-hi px-3.5 py-2 text-left text-sm text-fg hover:border-line-hi">
                {s}
              </button>
            ))}
          </div>
        </div>
      )}

      <ol className="flex flex-col gap-3" aria-label="Conversación" aria-live="polite">
        {messages.map((m, i) => (
          <li key={m.id} className={cn("flex", m.role === "user" ? "justify-end" : "justify-start")}>
            {m.role === "user" ? (
              <p className="max-w-[85%] whitespace-pre-wrap rounded-[20px] rounded-br-md bg-fg px-3.5 py-2.5 text-[15px] text-bg">{m.content}</p>
            ) : (
              <div className={cn("max-w-[92%] rounded-[20px] rounded-bl-md border px-3.5 py-2.5 text-[15px] leading-relaxed text-silver", m.error ? "border-bad/40 bg-bad/10 text-bad" : "border-line bg-card")}>
                {m.content ? <Markdown text={m.content} /> : busy && i === messages.length - 1 ? <span className="sr-only">Generando respuesta</span> : null}
                {busy && i === messages.length - 1 && status && (
                  <p className={cn("flex items-center gap-2 text-xs text-dim", m.content && "mt-2")} role="status">
                    {status.startsWith("Pensando") ? <Loader2 className="size-3.5 animate-spin" aria-hidden /> : <Database className="size-3.5" aria-hidden />}
                    {status}
                  </p>
                )}
              </div>
            )}
          </li>
        ))}
      </ol>
      <div ref={endRef} />

      <form
        onSubmit={(e) => {
          e.preventDefault();
          send(input);
        }}
        className="fixed inset-x-0 z-30 mx-auto max-w-2xl px-4"
        style={{ bottom: "calc(var(--safe-bottom) + 72px)" }}
      >
        <div className="flex items-end gap-2 rounded-[24px] border border-line-hi bg-card/95 p-1.5 pl-4 shadow-lg shadow-black/40 backdrop-blur-xl">
          <label htmlFor="assistant-input" className="sr-only">Mensaje para el asistente</label>
          <textarea
            id="assistant-input"
            ref={taRef}
            rows={1}
            value={input}
            maxLength={AI_MAX_MESSAGE}
            placeholder="Pregunta sobre tus datos…"
            onChange={(e) => {
              setInput(e.target.value);
              e.target.style.height = "";
              e.target.style.height = `${Math.min(e.target.scrollHeight, 140)}px`;
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                e.preventDefault();
                send(input);
              }
            }}
            className="max-h-[140px] min-h-10 flex-1 resize-none bg-transparent py-2 text-fg outline-none placeholder:text-dim"
          />
          {busy ? (
            <button type="button" onClick={() => abortRef.current?.abort()} className="grid size-10 shrink-0 place-items-center rounded-full bg-card-hi text-fg" aria-label="Detener respuesta">
              <Square className="size-4" fill="currentColor" aria-hidden />
            </button>
          ) : (
            <button type="submit" disabled={!input.trim()} className="grid size-10 shrink-0 place-items-center rounded-full bg-fg text-bg disabled:opacity-30" aria-label="Enviar">
              <ArrowUp className="size-5" strokeWidth={2.5} aria-hidden />
            </button>
          )}
        </div>
      </form>
    </div>
  );
}
