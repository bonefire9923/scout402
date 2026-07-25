import type { FacilitatorClient } from "@x402/core/server";
import type {
  PaymentPayload,
  PaymentRequirements,
} from "@x402/core/types";
import { NextRequest, NextResponse } from "next/server";
import { describe, expect, it } from "vitest";

import { executePaidJsonCall } from "./paid-service";
import { createProtectedJsonRoute } from "./x402-server";

const BUYER_PRIVATE_KEY = `0x${"11".repeat(32)}` as const;
const PAY_TO = "0x1111111111111111111111111111111111111111";
const TX_HASH = `0x${"ab".repeat(32)}`;

describe("executePaidJsonCall", () => {
  it("returns delivery plus decoded quote and settlement evidence", async () => {
    const facilitator: FacilitatorClient = {
      async getSupported() {
        return {
          extensions: [],
          kinds: [
            {
              x402Version: 2,
              scheme: "exact",
              network: "eip155:10143",
              extra: { extensions: [] },
            },
          ],
          signers: {
            "eip155:10143": [
              "0x7f6a2850669202519f0FE8aa912451238820Db86",
            ],
          },
        };
      },
      async verify(
        _payload: PaymentPayload,
        requirements: PaymentRequirements,
      ) {
        expect(requirements.amount).toBe("1000");
        expect(requirements.payTo).toBe(PAY_TO);
        return { isValid: true };
      },
      async settle() {
        return {
          success: true,
          transaction: TX_HASH,
          network: "eip155:10143",
        };
      },
    };

    const GET = createProtectedJsonRoute({
      serviceId: "source-lens",
      description: "Fetch verified source and ABI",
      payTo: PAY_TO,
      priceUsdc: "0.001",
      facilitator,
      handler: async () =>
        NextResponse.json({ delivery: { status: "verified" } }),
    });
    const localFetch: typeof fetch = async (input, init) =>
      GET(new NextRequest(new Request(input, init)));

    const result = await executePaidJsonCall({
      endpoint: "http://localhost:3000/api/services/source-lens",
      fetch: localFetch,
      privateKey: BUYER_PRIVATE_KEY,
      requestId: "request-1",
      service: {
        id: "source-lens",
        name: "SourceLens",
        capability: "contract-source",
        payTo: PAY_TO,
        priceUsdc: "0.001",
        atomicAmount: "1000",
      },
    });

    expect(result.delivery).toEqual({ delivery: { status: "verified" } });
    expect(result.quote).toEqual(
      expect.objectContaining({
        scheme: "exact",
        network: "eip155:10143",
        amount: "1000",
        payTo: PAY_TO,
      }),
    );
    expect(result.settlement).toEqual({
      success: true,
      transactionHash: TX_HASH,
      network: "eip155:10143",
    });
    expect(result.elapsedMs).toBeGreaterThanOrEqual(0);
  });

  it("retries once when a signed payment is rejected with HTTP 402", async () => {
    let verifyCalls = 0;
    let settleCalls = 0;
    let deliveryCalls = 0;
    const facilitator: FacilitatorClient = {
      async getSupported() {
        return {
          extensions: [],
          kinds: [
            {
              x402Version: 2,
              scheme: "exact",
              network: "eip155:10143",
              extra: { extensions: [] },
            },
          ],
          signers: {
            "eip155:10143": [
              "0x7f6a2850669202519f0FE8aa912451238820Db86",
            ],
          },
        };
      },
      async verify() {
        verifyCalls += 1;
        return verifyCalls === 1
          ? { isValid: false, invalidReason: "temporary_rpc_failure" }
          : { isValid: true };
      },
      async settle() {
        settleCalls += 1;
        return {
          success: true,
          transaction: TX_HASH,
          network: "eip155:10143",
        };
      },
    };
    const GET = createProtectedJsonRoute({
      serviceId: "source-lens",
      description: "Fetch verified source and ABI",
      payTo: PAY_TO,
      priceUsdc: "0.001",
      facilitator,
      handler: async () => {
        deliveryCalls += 1;
        return NextResponse.json({ delivery: { status: "verified" } });
      },
    });
    const localFetch: typeof fetch = async (input, init) =>
      GET(new NextRequest(new Request(input, init)));

    const result = await executePaidJsonCall({
      endpoint: "http://localhost:3000/api/services/source-lens",
      fetch: localFetch,
      privateKey: BUYER_PRIVATE_KEY,
      requestId: "request-retry",
      service: {
        id: "source-lens",
        name: "SourceLens",
        capability: "contract-source",
        payTo: PAY_TO,
        priceUsdc: "0.001",
        atomicAmount: "1000",
      },
    });

    expect(result.delivery).toEqual({ delivery: { status: "verified" } });
    expect(verifyCalls).toBe(2);
    expect(settleCalls).toBe(1);
    expect(deliveryCalls).toBe(1);
  });

  it("reports the facilitator reason when a signed payment remains HTTP 402", async () => {
    const facilitator: FacilitatorClient = {
      async getSupported() {
        return {
          extensions: [],
          kinds: [
            {
              x402Version: 2,
              scheme: "exact",
              network: "eip155:10143",
              extra: { extensions: [] },
            },
          ],
          signers: {
            "eip155:10143": [
              "0x7f6a2850669202519f0FE8aa912451238820Db86",
            ],
          },
        };
      },
      async verify() {
        return { isValid: false, invalidReason: "invalid_payload" };
      },
      async settle() {
        throw new Error("settle must not run after failed verification");
      },
    };
    const GET = createProtectedJsonRoute({
      serviceId: "source-lens",
      description: "Fetch verified source and ABI",
      payTo: PAY_TO,
      priceUsdc: "0.001",
      facilitator,
      handler: async () =>
        NextResponse.json({ delivery: { status: "verified" } }),
    });
    const localFetch: typeof fetch = async (input, init) =>
      GET(new NextRequest(new Request(input, init)));

    const call = executePaidJsonCall({
      endpoint: "http://localhost:3000/api/services/source-lens",
      fetch: localFetch,
      privateKey: BUYER_PRIVATE_KEY,
      requestId: "request-invalid",
      service: {
        id: "source-lens",
        name: "SourceLens",
        capability: "contract-source",
        payTo: PAY_TO,
        priceUsdc: "0.001",
        atomicAmount: "1000",
      },
    });

    await expect(call).rejects.toThrow(
      "SourceLens paid call failed with HTTP 402: invalid_payload",
    );
    await expect(call).rejects.toThrow(
      /x402 trace: .*signed 402 invalid_payload/,
    );
  });
});
