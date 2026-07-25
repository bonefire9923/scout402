import { describe, expect, it, vi } from "vitest";

import { createInternalServiceFetch } from "./internal-service-fetch";

describe("createInternalServiceFetch", () => {
  it("dispatches the paid service routes without a public self-request", async () => {
    const sourceLens = vi.fn(async () =>
      Response.json({ service: "source-lens" }),
    );
    const quickScan = vi.fn(async () =>
      Response.json({ service: "quick-scan" }),
    );
    const riskExplain = vi.fn(async () =>
      Response.json({ service: "risk-explain" }),
    );
    const internalFetch = createInternalServiceFetch({
      sourceLens,
      quickScan,
      riskExplain,
    });

    const sourceResponse = await internalFetch(
      "https://private.example/api/services/source-lens?target=0x123",
    );
    const quickResponse = await internalFetch(
      "https://private.example/api/services/quick-scan",
      {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ address: "0x123" }),
      },
    );
    const riskResponse = await internalFetch(
      "https://private.example/api/services/risk-explain",
      { method: "POST" },
    );

    expect(await sourceResponse.json()).toEqual({
      service: "source-lens",
    });
    expect(await quickResponse.json()).toEqual({
      service: "quick-scan",
    });
    expect(await riskResponse.json()).toEqual({
      service: "risk-explain",
    });
    expect(sourceLens).toHaveBeenCalledTimes(1);
    expect(quickScan).toHaveBeenCalledTimes(1);
    expect(riskExplain).toHaveBeenCalledTimes(1);
  });

  it("refuses routes outside the three-service catalog", async () => {
    const handler = vi.fn(async () => Response.json({ ok: true }));
    const internalFetch = createInternalServiceFetch({
      sourceLens: handler,
      quickScan: handler,
      riskExplain: handler,
    });

    const response = await internalFetch(
      "https://private.example/api/run",
      { method: "POST" },
    );

    expect(response.status).toBe(404);
    expect(handler).not.toHaveBeenCalled();
  });
});
