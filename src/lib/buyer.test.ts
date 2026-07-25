import type { FacilitatorClient } from "@x402/core/server";
import type {
  PaymentPayload,
  PaymentRequirements,
} from "@x402/core/types";
import { decodePaymentResponseHeader } from "@x402/core/http";
import { NextRequest, NextResponse } from "next/server";
import { describe, expect, it } from "vitest";

import { createBuyerPaymentFetch } from "./buyer";
import { createProtectedJsonRoute } from "./x402-server";

const BUYER_PRIVATE_KEY = `0x${"11".repeat(32)}` as const;
const PAY_TO = "0x1111111111111111111111111111111111111111";
const TX_HASH = `0x${"ab".repeat(32)}`;

describe("createBuyerPaymentFetch", () => {
  it("turns one fetch into a validated 402 authorization and one settlement", async () => {
    let verifyCalls = 0;
    let settleCalls = 0;
    let paidHandlerCalls = 0;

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
        verifyCalls += 1;
        expect(requirements.amount).toBe("1000");
        expect(requirements.payTo).toBe(PAY_TO);
        return { isValid: true };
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
        paidHandlerCalls += 1;
        return NextResponse.json({ delivery: "verified source" });
      },
    });

    const localFetch: typeof fetch = async (input, init) => {
      return GET(new NextRequest(new Request(input, init)));
    };

    const paymentFetch = createBuyerPaymentFetch({
      privateKey: BUYER_PRIVATE_KEY,
      expectedAtomicAmount: "1000",
      expectedPayTo: PAY_TO,
      fetch: localFetch,
    });

    const response = await paymentFetch(
      "http://localhost:3000/api/services/source-lens",
      {
        headers: { accept: "application/json" },
      },
    );

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ delivery: "verified source" });
    expect(verifyCalls).toBe(1);
    expect(settleCalls).toBe(1);
    expect(paidHandlerCalls).toBe(1);

    const settlement = decodePaymentResponseHeader(
      response.headers.get("payment-response") ?? "",
    );
    expect(settlement.transaction).toBe(TX_HASH);
  });
});
