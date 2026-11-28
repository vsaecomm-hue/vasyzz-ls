import "server-only";
import { AnthropicProvider } from "./anthropic";
import type { AIProvider } from "./types";

/**
 * Provider registry. Configuration lives in server-only env vars:
 *   AI_PROVIDER=anthropic (default)
 *   AI_MODEL=claude-opus-5-5 (default)
 *   ANTHROPIC_API_KEY=…            (never NEXT_PUBLIC_)
 * Returns null when no provider is configured, so the UI can say so honestly.
 */
export function getAIProvider(): AIProvider | null {
  const provider = process.env.AI_PROVIDER ?? "anthropic";
  if (provider === "anthropic") {
    const key = process.env.ANTHROPIC_API_KEY;
    if (!key) return null;
    return new AnthropicProvider(process.env.AI_MODEL || "claude-opus-5-5", key);
  }
  // Add new adapters here (each implements AIProvider).
  return null;
}

export function aiConfigured(): boolean {
  return getAIProvider() !== null;
}
