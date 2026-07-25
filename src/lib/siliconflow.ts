export interface JsonCompletionRequest {
  system: string;
  user: string;
}

export interface JsonCompletionClient {
  completeJson(request: JsonCompletionRequest): Promise<unknown>;
}

export interface SiliconFlowClientOptions {
  apiKey: string;
  baseUrl: string;
  fetch?: typeof fetch;
  model: string;
  timeoutMs?: number;
}

export class SiliconFlowClient implements JsonCompletionClient {
  readonly model: string;

  private readonly apiKey: string;
  private readonly baseUrl: string;
  private readonly fetch: typeof fetch;
  private readonly timeoutMs: number;

  constructor(options: SiliconFlowClientOptions) {
    if (!options.apiKey.trim()) {
      throw new Error("SILICONFLOW_API_KEY 不能为空");
    }
    if (!options.model.trim()) {
      throw new Error("SILICONFLOW_MODEL 不能为空");
    }

    this.apiKey = options.apiKey;
    this.baseUrl = options.baseUrl.replace(/\/+$/, "");
    this.fetch = options.fetch ?? fetch;
    this.model = options.model;
    this.timeoutMs = options.timeoutMs ?? 25_000;
  }

  async completeJson<T = unknown>(
    request: JsonCompletionRequest,
  ): Promise<T> {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), this.timeoutMs);

    try {
      const response = await this.fetch(
        `${this.baseUrl}/chat/completions`,
        {
          method: "POST",
          headers: {
            authorization: `Bearer ${this.apiKey}`,
            "content-type": "application/json",
          },
          body: JSON.stringify({
            model: this.model,
            messages: [
              { role: "system", content: request.system },
              { role: "user", content: request.user },
            ],
            response_format: { type: "json_object" },
            temperature: 0.2,
          }),
          signal: controller.signal,
        },
      );

      if (!response.ok) {
        throw new Error(`SiliconFlow request failed with HTTP ${response.status}`);
      }

      const payload = (await response.json()) as {
        choices?: Array<{ message?: { content?: string } }>;
      };
      const content = payload.choices?.[0]?.message?.content;
      if (!content) {
        throw new Error("SiliconFlow response is missing message content");
      }

      return parseJsonContent<T>(content);
    } catch (error) {
      if (error instanceof Error && error.name === "AbortError") {
        throw new Error("SiliconFlow request timed out");
      }
      throw error;
    } finally {
      clearTimeout(timeout);
    }
  }
}

export async function discoverSiliconFlowModels(options: {
  apiKey: string;
  baseUrl: string;
  fetch?: typeof fetch;
}): Promise<string[]> {
  const baseUrl = options.baseUrl.replace(/\/+$/, "");
  const response = await (options.fetch ?? fetch)(`${baseUrl}/models`, {
    headers: { authorization: `Bearer ${options.apiKey}` },
    cache: "no-store",
  });

  if (!response.ok) {
    throw new Error(
      `SiliconFlow model discovery failed with HTTP ${response.status}`,
    );
  }

  const payload = (await response.json()) as {
    data?: Array<{ id?: unknown }>;
  };
  return (payload.data ?? [])
    .map(({ id }) => id)
    .filter((id): id is string => typeof id === "string" && id.length > 0);
}

function parseJsonContent<T>(content: string): T {
  const trimmed = content.trim();
  const withoutFence = trimmed
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/, "");

  try {
    return JSON.parse(withoutFence) as T;
  } catch {
    throw new Error("SiliconFlow returned invalid JSON");
  }
}
