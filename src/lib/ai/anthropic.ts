import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import type { AIEvent, AIProvider, AIRunResult, AITool, ChatMessage } from "./types";

const MAX_TOOL_ROUNDS = 8;

/**
 * Claude adapter: manual streaming tool loop on the Messages API (beta
 * namespace for server-side refusal fallbacks). Runs only on the server; the
 * API key never reaches the browser.
 */
export class AnthropicProvider implements AIProvider {
  readonly id = "anthropic";
  private client: Anthropic;

  constructor(
    readonly model: string,
    apiKey: string,
  ) {
    this.client = new Anthropic({ apiKey, maxRetries: 2, timeout: 120_000 });
  }

  async run({ system, context, history, tools, onEvent, signal }: {
    system: string; context: string; history: ChatMessage[]; tools: AITool[]; onEvent: (e: AIEvent) => void; signal?: AbortSignal;
  }): Promise<AIRunResult> {
    const apiTools: Anthropic.Beta.BetaTool[] = tools.map((t) => ({
      name: t.name,
      description: t.description,
      input_schema: t.inputSchema as Anthropic.Beta.BetaTool.InputSchema,
      // Inputs stream as generated; the server no longer validates them, so
      // every input is validated with the tool's zod schema before running.
      eager_input_streaming: true,
    }));
    const byName = new Map(tools.map((t) => [t.name, t]));
    const messages: Anthropic.Beta.BetaMessageParam[] = history.map((m) => ({ role: m.role, content: m.content }));
    const toolCalls: AIRunResult["toolCalls"] = [];
    const usage = { input: 0, output: 0 };
    let text = "";
    let model = this.model;

    for (let round = 0; round <= MAX_TOOL_ROUNDS; round++) {
      const stream = this.client.beta.messages.stream(
        {
          model: this.model,
          max_tokens: 64000,
          // Stable instructions first (cacheable prefix), volatile context after.
          system: [
            { type: "text", text: system, cache_control: { type: "ephemeral" } },
            { type: "text", text: context },
          ],
          tools: apiTools,
          messages,
          output_config: { effort: "medium" },
          // If the model declines for safety reasons, the API re-runs the same
          // request on a fallback model inside this call.
          betas: ["server-side-fallback-2026-07-01"],
          fallbacks: "default",
        },
        { signal },
      );
      stream.on("text", (delta) => {
        text += delta;
        onEvent({ type: "text", delta });
      });
      const message = await stream.finalMessage();
      model = message.model;
      usage.input += message.usage.input_tokens;
      usage.output += message.usage.output_tokens;

      if (message.stop_reason === "refusal") return { text, toolCalls, model, stop: "refusal", usage };
      if (message.stop_reason === "pause_turn") {
        messages.push({ role: "assistant", content: message.content });
        continue;
      }
      const uses = message.content.filter((b): b is Anthropic.Beta.BetaToolUseBlock => b.type === "tool_use");
      if (uses.length === 0) return { text, toolCalls, model, stop: message.stop_reason === "max_tokens" ? "max_tokens" : "end", usage };
      if (message.stop_reason === "max_tokens") return { text, toolCalls, model, stop: "max_tokens", usage };
      if (round === MAX_TOOL_ROUNDS) return { text, toolCalls, model, stop: "tool_limit", usage };

      messages.push({ role: "assistant", content: message.content });
      // Parallel tool calls: run them concurrently, return all results in ONE user message.
      const results = await Promise.all(
        uses.map(async (use): Promise<Anthropic.Beta.BetaToolResultBlockParam> => {
          const tool = byName.get(use.name);
          if (!tool) return { type: "tool_result", tool_use_id: use.id, is_error: true, content: `Herramienta desconocida: ${use.name}` };
          const parsed = tool.parse.safeParse(use.input);
          if (!parsed.success) {
            toolCalls.push({ name: use.name, input: use.input, ok: false });
            return { type: "tool_result", tool_use_id: use.id, is_error: true, content: `Entrada no válida: ${parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; ")}` };
          }
          onEvent({ type: "tool", name: tool.name, label: tool.label });
          try {
            const out = await tool.run(parsed.data);
            toolCalls.push({ name: use.name, input: parsed.data, ok: true });
            return { type: "tool_result", tool_use_id: use.id, content: JSON.stringify(out) };
          } catch (err) {
            toolCalls.push({ name: use.name, input: parsed.data, ok: false });
            console.error("[assistant tool]", use.name, err);
            return { type: "tool_result", tool_use_id: use.id, is_error: true, content: "No se pudieron leer los datos." };
          }
        }),
      );
      messages.push({ role: "user", content: results });
      if (text && !text.endsWith("\n")) {
        text += "\n\n";
        onEvent({ type: "text", delta: "\n\n" });
      }
    }
    return { text, toolCalls, model, stop: "tool_limit", usage };
  }
}
