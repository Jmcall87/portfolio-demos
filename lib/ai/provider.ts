export interface ChatMessage {
  role: "system" | "user" | "assistant";
  content: string;
}

export interface ProviderInfo {
  mode: "live" | "mock";
  model: string;
}

const DEFAULT_MODEL = "gpt-4o-mini";

export function providerInfo(): ProviderInfo {
  return {
    mode: process.env.OPENAI_API_KEY ? "live" : "mock",
    model: process.env.OPENAI_MODEL || DEFAULT_MODEL,
  };
}

/**
 * Calls an OpenAI-compatible chat completion endpoint. The key stays on the
 * server; client components only ever see the JSON response from our routes.
 */
export async function callChat(
  messages: ChatMessage[],
  options?: { temperature?: number; json?: boolean; maxTokens?: number },
): Promise<string> {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) throw new Error("No API key configured.");

  const baseUrl = (process.env.OPENAI_BASE_URL || "https://api.openai.com/v1").replace(/\/$/, "");
  const model = process.env.OPENAI_MODEL || DEFAULT_MODEL;

  const response = await fetch(`${baseUrl}/chat/completions`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model,
      messages,
      temperature: options?.temperature ?? 0.2,
      max_tokens: options?.maxTokens ?? 700,
      ...(options?.json ? { response_format: { type: "json_object" } } : {}),
    }),
    signal: AbortSignal.timeout(25_000),
  });

  if (!response.ok) {
    const detail = await response.text().catch(() => "");
    throw new Error(`Provider returned ${response.status}: ${detail.slice(0, 240)}`);
  }

  const payload = (await response.json()) as {
    choices?: Array<{ message?: { content?: string | null } }>;
  };

  const content = payload.choices?.[0]?.message?.content?.trim();
  if (!content) throw new Error("Provider returned an empty completion.");
  return content;
}

/** Small deterministic PRNG helpers so mock output is stable across requests. */
export function hashString(value: string): number {
  let hash = 2166136261;
  for (let index = 0; index < value.length; index += 1) {
    hash ^= value.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

export function seededRange(seed: string, min: number, max: number): number {
  return min + ((hashString(seed) % 1000) / 1000) * (max - min);
}

export function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
