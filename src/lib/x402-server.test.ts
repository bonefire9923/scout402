import { decodePaymentRequiredHeader } from "@x402/core/http";
import type { FacilitatorClient } from "@x402/core/server";
import { NextRequest, NextResponse } from "next/server";
import { describe, expect, it } from "vitest";

import { createProtectedJsonRoute } from "./x402-server";

const PAY_TO = "0x1111111111111111111111111111111111111111";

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
    throw new Error("verify should not run for an unpaid request");
  },
  async settle() {
    throw new Error("settle should not run for an unpaid request");
  },
};

describe("createProtectedJsonRoute", () => {
  it("returns a standards-based Monad Testnet 402 before the protected handler runs", async () => {
    let handlerCalls = 0;
    const GET = createProtectedJsonRoute({
      serviceId: "source-lens",
      description: "Fetch verified source and ABI",
      payTo: PAY_TO,
      priceUsdc: "0.001",
      facilitator,
      handler: async () => {
        handlerCalls += 1;
        return NextResponse.json({ secret: "delivery" });
      },
    });

    const response = await GET(
      new NextRequest("http://localhost:3000/api/services/source-lens", {
        headers: { accept: "application/json" },
      }),
    );

    expect(response.status).toBe(402);
    expect(handlerCalls).toBe(0);

    const paymentRequired = decodePaymentRequiredHeader(
      response.headers.get("payment-required") ?? "",
    );

    expect(paymentRequired.x402Version).toBe(2);
    expect(paymentRequired.accepts).toEqual([
      expect.objectContaining({
        scheme: "exact",
        network: "eip155:10143",
        asset: "0x534b2f3A21130d7a60830c2Df862319e593943A3",
        amount: "1000",
        payTo: PAY_TO,
      }),
    ]);
  });
});
