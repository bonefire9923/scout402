import { describe, expect, it } from "vitest";

import {
  MONAD_TESTNET,
  assertMonadTestnetChainId,
  validatePaymentRequirement,
} from "./network";

const SOURCE_LENS_PAY_TO = "0x1111111111111111111111111111111111111111";

describe("Monad Testnet payment guard", () => {
  it.each([10143, "10143", "0x279f"])(
    "accepts the locked Monad Testnet identity: %s",
    (chainId) => {
      expect(() => assertMonadTestnetChainId(chainId)).not.toThrow();
    },
  );

  it.each([143, "eip155:143", "0x8f", "0x1"])(
    "stops before signing on any other network: %s",
    (chainId) => {
      expect(() => assertMonadTestnetChainId(chainId)).toThrow(
        "网络不匹配：Scout402 只允许 Monad Testnet (10143)",
      );
    },
  );

  it("accepts a 402 quote only when network, asset, amount and receiver match", () => {
    expect(() =>
      validatePaymentRequirement(
        {
          scheme: "exact",
          network: "eip155:10143",
          asset: MONAD_TESTNET.usdc,
          amount: "1000",
          payTo: SOURCE_LENS_PAY_TO,
        },
        {
          expectedAtomicAmount: "1000",
          expectedPayTo: SOURCE_LENS_PAY_TO,
        },
      ),
    ).not.toThrow();
  });

  it.each([
    {
      patch: { network: "eip155:143" },
      message: "402 网络与 Monad Testnet 不匹配",
    },
    {
      patch: { asset: "0x2222222222222222222222222222222222222222" },
      message: "402 资产不是锁定的 Testnet USDC",
    },
    {
      patch: { amount: "3000" },
      message: "402 报价与服务目录不一致",
    },
    {
      patch: { payTo: "0x3333333333333333333333333333333333333333" },
      message: "402 收款地址与服务目录不一致",
    },
    {
      patch: { scheme: "upto" },
      message: "402 支付模式不是 exact",
    },
  ])("rejects a mismatched quote before signing: $message", ({ patch, message }) => {
    expect(() =>
      validatePaymentRequirement(
        {
          scheme: "exact",
          network: "eip155:10143",
          asset: MONAD_TESTNET.usdc,
          amount: "1000",
          payTo: SOURCE_LENS_PAY_TO,
          ...patch,
        },
        {
          expectedAtomicAmount: "1000",
          expectedPayTo: SOURCE_LENS_PAY_TO,
        },
      ),
    ).toThrow(message);
  });
});
