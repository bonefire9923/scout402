import type { PaymentRequirements } from "@x402/core/types";
import { describe, expect, it } from "vitest";

import { createPaymentRequirementsSelector } from "./x402-client";
import { MONAD_TESTNET } from "./network";

const PAY_TO = "0x1111111111111111111111111111111111111111";

function requirement(
  patch: Partial<PaymentRequirements> = {},
): PaymentRequirements {
  return {
    scheme: "exact",
    network: MONAD_TESTNET.network,
    asset: MONAD_TESTNET.usdc,
    amount: "1000",
    payTo: PAY_TO,
    maxTimeoutSeconds: 300,
    extra: {
      name: "USDC",
      version: "2",
    },
    ...patch,
  };
}

describe("createPaymentRequirementsSelector", () => {
  it("returns the only quote after validating every payment boundary", () => {
    const select = createPaymentRequirementsSelector({
      expectedAtomicAmount: "1000",
      expectedPayTo: PAY_TO,
    });

    expect(select(2, [requirement()])).toEqual(requirement());
  });

  it("rejects an unsupported protocol version before signing", () => {
    const select = createPaymentRequirementsSelector({
      expectedAtomicAmount: "1000",
      expectedPayTo: PAY_TO,
    });

    expect(() => select(1, [requirement()])).toThrow(
      "只允许 x402 v2 支付",
    );
  });

  it("rejects missing or mismatched quotes before signing", () => {
    const select = createPaymentRequirementsSelector({
      expectedAtomicAmount: "1000",
      expectedPayTo: PAY_TO,
    });

    expect(() => select(2, [])).toThrow("服务没有返回可用的 x402 报价");
    expect(() =>
      select(2, [requirement({ network: "eip155:143" })]),
    ).toThrow("402 网络与 Monad Testnet 不匹配");
  });
});
