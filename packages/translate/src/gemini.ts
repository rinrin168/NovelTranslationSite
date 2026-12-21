// Gemini API provider, ported from the phase 1 translate.mjs.
import { BadReplyError, DailyLimitError, StopError } from "./errors.ts";
import { REPLY_JSON_SCHEMA } from "./prompt.ts";

export type Usage = { inputTokens: number; cachedTokens: number; outputTokens: number };

export type ProviderRequest = {
  model: string;
  system: string;
  user: string;
  /** The shape of the reply. Translation replies are the default. */
  schema?: object;
  signal?: AbortSignal;
};
export type ProviderResult = { json: unknown; usage: Usage; /** Set when a different model than the one asked for answered. */ model?: string };

export interface Provider {
  complete(req: ProviderRequest): Promise<ProviderResult>;
}

export type GeminiHooks = {
  /** Called before every HTTP request. Throw DailyLimitError to stop. Also the place to wait. */
  beforeRequest?: (model: string) => Promise<void>;
  /** Called after every HTTP response, to record usage. */
  afterRequest?: (model: string, usage: Usage) => Promise<void>;
  sleep?: (seconds: number) => Promise<void>;
  log?: (message: string) => void;
  fetch?: typeof fetch;
  /** Defaults to Google's address. Override only for a proxy or a local test stand-in. */
  baseUrl?: string;
};

const realSleep = (seconds: number) => new Promise<void>((r) => setTimeout(r, seconds * 1000));

export function geminiProvider(apiKey: string | undefined, hooks: GeminiHooks = {}): Provider {
  if (!apiKey) throw new StopError("GEMINI_API_KEY is missing. Check your .env file.");
  const sleep = hooks.sleep ?? realSleep;
  const log = hooks.log ?? (() => {});
  const doFetch = hooks.fetch ?? fetch;
  const baseUrl = (hooks.baseUrl || "https://generativelanguage.googleapis.com").replace(/\/$/, "");

  return {
    async complete({ model, system, user, schema, signal }) {
      for (let tries = 1; ; tries++) {
        await hooks.beforeRequest?.(model);
        let res: Response;
        let body: any; // eslint-disable-line @typescript-eslint/no-explicit-any
        try {
          res = await doFetch(
            `${baseUrl}/v1beta/models/${encodeURIComponent(model)}:generateContent`,
            {
              method: "POST",
              headers: { "Content-Type": "application/json", "x-goog-api-key": apiKey },
              body: JSON.stringify({
                systemInstruction: { parts: [{ text: system }] },
                contents: [{ role: "user", parts: [{ text: user }] }],
                generationConfig: {
                  responseMimeType: "application/json",
                  responseJsonSchema: schema ?? REPLY_JSON_SCHEMA,
                },
              }),
              signal: signal ? AbortSignal.any([signal, AbortSignal.timeout(180_000)]) : AbortSignal.timeout(180_000),
            },
          );
          body = await res.json();
        } catch (e) {
          if (signal?.aborted) throw e;
          if (tries >= 3) throw new StopError(`Could not reach Gemini: ${(e as Error).message}`);
          log("Connection problem. Waiting 30 seconds.");
          await sleep(30);
          continue;
        }

        const meta = body?.usageMetadata ?? {};
        await hooks.afterRequest?.(model, {
          inputTokens: meta.promptTokenCount ?? 0,
          cachedTokens: meta.cachedContentTokenCount ?? 0,
          outputTokens: (meta.candidatesTokenCount ?? 0) + (meta.thoughtsTokenCount ?? 0),
        });

        if (res.ok) {
          const blocked = body.promptFeedback?.blockReason;
          if (blocked) throw new BadReplyError(`Gemini refused this part: ${blocked}`);
          const answer = body.candidates?.[0];
          const parts: { text?: string; thought?: boolean }[] = answer?.content?.parts ?? [];
          const json = parts.filter((p) => !p.thought).map((p) => p.text ?? "").join("");
          if (!json) throw new BadReplyError(`empty reply (${answer?.finishReason ?? "no reason"})`);
          try {
            return {
              json: JSON.parse(json),
              usage: {
                inputTokens: meta.promptTokenCount ?? 0,
                cachedTokens: meta.cachedContentTokenCount ?? 0,
                outputTokens: (meta.candidatesTokenCount ?? 0) + (meta.thoughtsTokenCount ?? 0),
              },
            };
          } catch {
            throw new BadReplyError("reply was not valid JSON");
          }
        }

        const message: string = body?.error?.message ?? `error ${res.status}`;
        const daily = /PerDay/i.test(JSON.stringify(body));
        // Too many requests from us (429) needs a full minute. A spike of demand on Google's side (5xx)
        // usually clears in seconds, so wait briefly and try more times.
        const tooFast = res.status === 429;
        const overloaded = res.status >= 500;
        if (daily) throw new DailyLimitError();
        const maxTries = overloaded ? 5 : 3;
        if (!(tooFast || overloaded) || tries >= maxTries) throw new StopError(`Gemini said: ${message}`);
        const wait = tooFast ? 60 : tries * 10;
        log(`Gemini is busy. Waiting ${wait} seconds.`);
        await sleep(wait);
      }
    },
  };
}
