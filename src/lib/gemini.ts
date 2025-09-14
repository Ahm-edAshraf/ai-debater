import { GoogleGenAI } from "@google/genai";

export function getGeminiClient() {
  const apiKey = process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY;
  if (!apiKey) {
    throw new Error("Missing GEMINI_API_KEY (or GOOGLE_API_KEY) env var");
  }
  return new GoogleGenAI({ apiKey });
}

export const DEFAULT_MODEL = process.env.GEMINI_MODEL || "gemini-2.5-flash";

const DEFAULT_FALLBACKS = (process.env.GEMINI_FALLBACK_MODELS || "gemini-2.0-flash-001").split(",").map((s) => s.trim()).filter(Boolean);

export function toHttpStatus(err: unknown): number | undefined {
  if (!err || typeof err !== "object") return undefined;
  const e = err as Record<string, unknown>;
  if (typeof e.status === "number") return e.status;
  const code = e.code;
  if (typeof code === "number") return code;
  if (typeof code === "string") {
    const n = Number(code);
    if (!Number.isNaN(n)) return n;
  }
  const response = e["response"];
  if (response && typeof response === "object") {
    const r = response as Record<string, unknown>;
    if (typeof r.status === "number") return r.status;
  }
  return undefined;
}

function sleep(ms: number) {
  return new Promise((res) => setTimeout(res, ms));
}

export async function generateTextWithRetry(params: {
  ai: GoogleGenAI;
  contents: string;
  model?: string;
  temperature?: number;
  thinkingBudget?: number; // 0 disables thinking on 2.5 Flash
  retries?: number;
  baseDelayMs?: number;
  maxDelayMs?: number;
  fallbacks?: string[];
}): Promise<{ text: string; modelUsed: string }>
{
  const {
    ai,
    contents,
    model = DEFAULT_MODEL,
    temperature,
    thinkingBudget = Number(process.env.GEMINI_THINKING_BUDGET ?? 0),
    retries = 3,
    baseDelayMs = 500,
    maxDelayMs = 3000,
    fallbacks = DEFAULT_FALLBACKS,
  } = params;

  const models: string[] = [model, ...fallbacks.filter((m) => m && m !== model)];

  let lastError: unknown = undefined;

  for (const m of models) {
    for (let attempt = 0; attempt <= retries; attempt++) {
      try {
        const response = await ai.models.generateContent({
          model: m,
          contents,
          config: {
            ...(typeof temperature === "number" ? { temperature } : {}),
            ...(typeof thinkingBudget === "number" ? { thinkingConfig: { thinkingBudget } } : {}),
          },
        } as unknown as Parameters<typeof ai.models.generateContent>[0]);

        const maybe = response as unknown as Record<string, unknown>;
        const text = typeof maybe.text === "string"
          ? (maybe.text as string)
          : typeof maybe.output_text === "string"
          ? (maybe.output_text as string)
          : "";

        return { text, modelUsed: m };
      } catch (err) {
        lastError = err;
        const status = toHttpStatus(err);
        const msg = err instanceof Error ? err.message.toLowerCase() : "";
        const retriable =
          status === 429 ||
          status === 408 ||
          status === 500 ||
          status === 503 ||
          msg.includes("overloaded") ||
          msg.includes("unavailable") ||
          msg.includes("timeout") ||
          msg.includes("rate");

        if (attempt < retries && retriable) {
          const backoff = Math.min(maxDelayMs, Math.round(baseDelayMs * Math.pow(2, attempt)));
          const jitter = Math.floor(Math.random() * 150);
          await sleep(backoff + jitter);
          continue;
        }
        // break inner loop, try next model if available
        break;
      }
    }
  }

  if (lastError instanceof Error) throw lastError;
  throw new Error("Failed to generate text");
}

