import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import type { z } from "zod";

/**
 * Claude models, per the blueprint:
 *  - fast  (Claude Haiku 5.5): meal-photo estimates and reminder wording
 *  - smart (Claude Sonnet 5.5): daily plans, weekly insights, coach
 */
export const MODELS = {
  fast: "claude-haiku-5-5",
  smart: "claude-sonnet-5-5",
} as const;

export function aiConnected(): boolean {
  return Boolean(process.env.ANTHROPIC_API_KEY?.trim());
}

export class AiNotConnectedError extends Error {
  constructor() {
    super("AI not connected: ANTHROPIC_API_KEY is not set on the server.");
  }
}

export class AiRefusedError extends Error {}

let client: Anthropic | undefined;
function anthropic() {
  if (!aiConnected()) throw new AiNotConnectedError();
  client ??= new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });
  return client;
}

type Content = Anthropic.Beta.BetaContentBlockParam[] | string;

/**
 * One Claude call that returns JSON validated against a zod schema.
 * Sonnet calls carry the server-side refusal fallback; Haiku has none.
 */
export async function claudeJSON<S extends z.ZodType>(opts: {
  model: keyof typeof MODELS;
  system: string;
  content: Content;
  schema: S;
  maxTokens?: number;
  effort?: "low" | "medium" | "high";
}): Promise<{ data: z.infer<S>; model: string }> {
  const model = MODELS[opts.model];
  const response = await anthropic().beta.messages.parse({
    model,
    max_tokens: opts.maxTokens ?? 4000,
    system: [{ type: "text", text: opts.system, cache_control: { type: "ephemeral" } }],
    messages: [{ role: "user", content: opts.content }],
    output_config: {
      format: betaZodOutputFormat(opts.schema),
      effort: opts.effort ?? "low",
    },
    ...(opts.model === "smart"
      ? { betas: ["server-side-fallback-2026-07-01"], fallbacks: "default" as const }
      : {}),
  });

  if (response.stop_reason === "refusal") throw new AiRefusedError("Claude declined this request.");
  if (response.parsed_output == null) throw new Error(`Claude returned no usable JSON (stop: ${response.stop_reason}).`);
  return { data: response.parsed_output as z.infer<S>, model: response.model };
}

/** Maps a thrown error to an honest HTTP response for AI routes. */
export function aiErrorResponse(err: unknown) {
  if (err instanceof AiNotConnectedError) {
    return Response.json({ error: "ai_not_connected", message: err.message }, { status: 503 });
  }
  if (err instanceof AiRefusedError) {
    return Response.json({ error: "ai_refused", message: err.message }, { status: 422 });
  }
  if (err instanceof Anthropic.AuthenticationError) {
    return Response.json({ error: "ai_bad_key", message: "The Anthropic API key was rejected. Check ANTHROPIC_API_KEY." }, { status: 503 });
  }
  if (err instanceof Anthropic.RateLimitError) {
    return Response.json({ error: "ai_rate_limited", message: "Claude is busy. Try again in a minute." }, { status: 429 });
  }
  if (err instanceof Anthropic.APIError) {
    return Response.json({ error: "ai_error", message: `Claude API error ${err.status ?? ""}`.trim() }, { status: 502 });
  }
  console.error(err);
  return Response.json({ error: "server_error", message: err instanceof Error ? err.message : "Unexpected error" }, { status: 500 });
}
