import { describe, expect, it, vi } from "vitest";

import {
  SiliconFlowClient,
  discoverSiliconFlowModels,
} from "./siliconflow";

describe("SiliconFlowClient", () => {
  it("uses the OpenAI-compatible chat endpoint and parses JSON", async () => {
    const request = vi.fn(async (_input: RequestInfo | URL, init?: RequestInit) => {
      expect(init?.headers).toEqual(
        expect.objectContaining({
          authorization: "Bearer test-secret",
          "content-type": "application/json",
        }),
      );
      expect(JSON.parse(String(init?.body))).toEqual(
        expect.objectContaining({
          model: "frontier-model",
          response_format: { type: "json_object" },
        }),
      );

      return Response.json({
        choices: [
          {
            message: {
              content: '```json\n{"goalSummary":"检查权限风险"}\n```',
            },
          },
        ],
      });
    });
    const client = new SiliconFlowClient({
      apiKey: "test-secret",
      baseUrl: "https://api.siliconflow.cn/v1",
      fetch: request as typeof fetch,
      model: "frontier-model",
    });

    await expect(
      client.completeJson<{ goalSummary: string }>({
        system: "Return JSON.",
        user: "Inspect this contract.",
      }),
    ).resolves.toEqual({ goalSummary: "检查权限风险" });
    expect(String(request.mock.calls[0]?.[0])).toBe(
      "https://api.siliconflow.cn/v1/chat/completions",
    );
  });

  it("never includes the API key in upstream errors", async () => {
    const client = new SiliconFlowClient({
      apiKey: "do-not-leak",
      baseUrl: "https://api.siliconflow.cn/v1/",
      fetch: (async () =>
        new Response("bad gateway", { status: 502 })) as typeof fetch,
      model: "frontier-model",
    });

    const error = await client
      .completeJson({ system: "Return JSON.", user: "test" })
      .catch((reason: unknown) => reason);

    expect(String(error)).toContain("HTTP 502");
    expect(String(error)).not.toContain("do-not-leak");
    expect(String(error)).not.toContain("bad gateway");
  });
});

describe("discoverSiliconFlowModels", () => {
  it("returns model ids from the authenticated models endpoint", async () => {
    const request = vi.fn(async (_input: RequestInfo | URL) =>
      Response.json({
        data: [
          { id: "provider/model-a" },
          { id: "provider/model-b" },
        ],
      }),
    );

    await expect(
      discoverSiliconFlowModels({
        apiKey: "test-secret",
        baseUrl: "https://api.siliconflow.cn/v1",
        fetch: request as typeof fetch,
      }),
    ).resolves.toEqual(["provider/model-a", "provider/model-b"]);
    expect(String(request.mock.calls[0]?.[0])).toBe(
      "https://api.siliconflow.cn/v1/models",
    );
  });
});
