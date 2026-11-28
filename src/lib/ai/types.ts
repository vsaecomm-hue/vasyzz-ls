import type { z } from "zod";

/**
 * Provider-neutral AI contracts. Nothing here depends on a specific vendor:
 * swapping Anthropic for another provider means writing one new adapter that
 * implements `AIProvider`; tools, routes and UI stay unchanged.
 */

/** A read-only data tool the model may call. Executed server-side with the user's RLS client. */
export type AITool<I = unknown> = {
  name: string;
  /** Human label shown in the UI while it runs, e.g. "Consultando finanzas". */
  label: string;
  description: string;
  /** JSON Schema of the input (draft 2020-12 subset). */
  inputSchema: Record<string, unknown>;
  /** Validates the (untrusted) model-provided input before running. */
  parse: z.ZodType<I>;
  run: (input: I) => Promise<unknown>;
};

export type ChatMessage = { role: "user" | "assistant"; content: string };

export type AIEvent =
  | { type: "text"; delta: string }
  | { type: "tool"; name: string; label: string }
  | { type: "done"; text: string }
  | { type: "error"; message: string };

export type AIRunResult = {
  text: string;
  toolCalls: { name: string; input: unknown; ok: boolean }[];
  model: string;
  stop: "end" | "refusal" | "max_tokens" | "tool_limit";
  usage: { input: number; output: number };
};

export interface AIProvider {
  readonly id: string;
  readonly model: string;
  run(opts: {
    system: string;
    /** Volatile per-request context (date, timezone…), kept out of the cached prefix. */
    context: string;
    history: ChatMessage[];
    tools: AITool[];
    onEvent: (e: AIEvent) => void;
    signal?: AbortSignal;
  }): Promise<AIRunResult>;
}
