// A second translation service for when Gemini is busy or its free requests are used up.
// Works with any service that speaks the common "chat completions" format (Groq, OpenRouter, Mistral, ...).
import { BadReplyError, StopError } from "./errors.ts";
import type { Provider, ProviderRequest, ProviderResult } from "./gemini.ts";
import { REPLY_JSON_SCHEMA } from "./prompt.ts";

export type FallbackOptions = {
  apiKey: string;
  /** For example https://api.groq.com/openai/v1 */
  baseUrl: string;
  model: string;
  /** Ask for the strict "JSON schema" reply format instead of plain JSON. Some models need it. */
  strictJson?: boolean;
  /** Extra fields for the request body, for example { reasoning_effort: "low" }. */
  extraBody?: Record<string, unknown>;
  fetch?: typeof fetch;
  sleep?: (seconds: number) => Promise<void>;
  log?: (message: string) => void;
};

const realSleep = (seconds: number) => new Promise<void>((r) => setTimeout(r, seconds * 1000));

/** Some models think out loud or wrap the answer in a code fence. Keep only the JSON. */
export function jsonFromText(text: string): unknown {
  const cleaned = text
    .replace(/<think>[\s\S]*?<\/think>/g, "")
    .replace(/^\s*```(?:json)?\s*/i, "")
    .replace(/\s*```\s*$/, "")
    .trim();
  try {
    return JSON.parse(cleaned);
  } catch {
    const start = cleaned.indexOf("{");
    const end = cleaned.lastIndexOf("}");
    if (start >= 0 && end > start) return JSON.parse(cleaned.slice(start, end + 1));
    throw new BadReplyError("reply was not valid JSON");
  }
}

export function openAiCompatibleProvider(options: FallbackOptions): Provider {
  const { apiKey, model } = options;
  const baseUrl = options.baseUrl.replace(/\/$/, "");
  const doFetch = options.fetch ?? fetch;
  const sleep = options.sleep ?? realSleep;
  const log = options.log ?? (() => {});

  return {
    async complete({ system, user, schema, signal }: ProviderRequest): Promise<ProviderResult> {
      const shape = JSON.stringify(schema ?? REPLY_JSON_SCHEMA);
      for (let tries = 1; ; tries++) {
        let res: Response;
        let body: any; // eslint-disable-line @typescript-eslint/no-explicit-any
        try {
          res = await doFetch(`${baseUrl}/chat/completions`, {
            method: "POST",
            headers: { "Content-Type": "application/json", Authorization: `Bearer ${apiKey}` },
            body: JSON.stringify({
              model,
              temperature: 0.3,
              response_format: options.strictJson
                ? { type: "json_schema", json_schema: { name: "reply", schema: schema ?? REPLY_JSON_SCHEMA } }
                : { type: "json_object" },
              ...options.extraBody,
              messages: [
                { role: "system", content: `${system}\n\nReply with only one JSON object that matches this JSON schema:\n${shape}` },
                { role: "user", content: user },
              ],
            }),
            signal: signal ? AbortSignal.any([signal, AbortSignal.timeout(180_000)]) : AbortSignal.timeout(180_000),
          });
          body = await res.json();
        } catch (e) {
          if (signal?.aborted) throw e;
          if (tries >= 2) throw new StopError(`Could not reach ${model}: ${(e as Error).message}`);
          await sleep(10);
          continue;
        }
        if (!res.ok) {
          const message: string = body?.error?.message ?? `error ${res.status}`;
          const busy = res.status === 429 || res.status >= 500;
          if (!busy || tries >= 2) throw new StopError(`${model} said: ${message}`);
          log(`${model} is busy. Waiting 20 seconds.`);
          await sleep(20);
          continue;
        }
        const text: string = body?.choices?.[0]?.message?.content ?? "";
        if (!text) throw new BadReplyError(`empty reply (${body?.choices?.[0]?.finish_reason ?? "no reason"})`);
        return {
          json: jsonFromText(text),
          usage: {
            inputTokens: body?.usage?.prompt_tokens ?? 0,
            cachedTokens: 0,
            outputTokens: body?.usage?.completion_tokens ?? 0,
          },
          model,
        };
      }
    },
  };
}

/**
 * Use the main provider; when it stops the chapter (busy for too long, or the daily limit), use the backup
 * service instead. After a failure the main one is skipped for a while, so each part does not wait again.
 */
export function withFallback(
  main: Provider,
  backup: Provider | null,
  options: { log?: (message: string) => void; now?: () => number; skipMinutes?: number } = {},
): Provider {
  if (!backup) return main;
  const log = options.log ?? (() => {});
  const now = options.now ?? Date.now;
  const skip = (options.skipMinutes ?? 10) * 60_000;
  return {
    async complete(req) {
      if (now() >= mainDownUntil) {
        try {
          return await main.complete(req);
        } catch (e) {
          if (!(e instanceof StopError) || req.signal?.aborted) throw e;
          mainDownUntil = now() + skip;
          log(`${e.message} Using the backup service for a while.`);
        }
      }
      return backup.complete(req);
    },
  };
}

// Shared by every chapter, so the second chapter does not wait through the same failures again.
let mainDownUntil = 0;
/** For tests. */
export function resetFallbackCooldown() {
  mainDownUntil = 0;
}
