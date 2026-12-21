import type { Quality } from "@nt/shared";

const num = (value: string | undefined, fallback: number) => {
  const n = Number(value);
  return Number.isFinite(n) && n > 0 ? n : fallback;
};

export type ModelConfig = { name: string; perDay: number; waitSeconds: number };

/** Model names and limits come from the environment, never from code. See .env.example. */
export function loadConfig(env = process.env) {
  const standard: ModelConfig = {
    name: env.MODEL_STANDARD || "gemini-3.5-flash-lite",
    perDay: num(env.REQUESTS_PER_DAY_STANDARD, 450),
    waitSeconds: 7,
  };
  const high: ModelConfig = {
    name: env.MODEL_HIGH || "gemini-3.8-flash",
    perDay: num(env.REQUESTS_PER_DAY_HIGH, 18),
    waitSeconds: 13,
  };
  const backup: ModelConfig = {
    name: env.MODEL_BACKUP || "gemini-3.1-flash-lite",
    perDay: num(env.REQUESTS_PER_DAY_BACKUP, standard.perDay),
    waitSeconds: 7,
  };
  return {
    databaseUrl: env.DATABASE_URL,
    /** Read each finished chapter for the lore wiki. Uses one more request per chapter. Set LORE_AUTO=off to stop. */
    loreAuto: !/^(off|0|false|no)$/i.test(env.LORE_AUTO ?? ""),
    geminiKey: env.GEMINI_API_KEY,
    /** A second service used when Gemini is busy or its daily limit is used up. Off unless all three are set. */
    fallback:
      env.FALLBACK_API_KEY && env.FALLBACK_BASE_URL && env.FALLBACK_MODEL
        ? {
            apiKey: env.FALLBACK_API_KEY,
            baseUrl: env.FALLBACK_BASE_URL,
            model: env.FALLBACK_MODEL,
            // gpt-oss models answer reliably only in the strict reply format, and with little "thinking".
            ...(/gpt-oss/i.test(env.FALLBACK_MODEL) ? { strictJson: true, extraBody: { reasoning_effort: "low" } } : {}),
          }
        : null,
    models: { standard, high, backup },
    primaryFor(quality: Quality) {
      return quality === "high" ? high : standard;
    },
    byName(name: string): ModelConfig {
      return [standard, high, backup].find((m) => m.name === name) ?? { name, perDay: standard.perDay, waitSeconds: 7 };
    },
  };
}

export type Config = ReturnType<typeof loadConfig>;
