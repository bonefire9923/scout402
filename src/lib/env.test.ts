import { describe, expect, it } from "vitest";

import { loadServerConfig } from "./env";

const VALID_ENV = {
  BUYER_PRIVATE_KEY: `0x${"11".repeat(32)}`,
  BUYER_EXPECTED_ADDRESS: "0x4444444444444444444444444444444444444444",
  BUYER_MAX_BUDGET_USDC: "0.01",
  SOURCE_LENS_PAY_TO: "0x1111111111111111111111111111111111111111",
  QUICK_SCAN_PAY_TO: "0x2222222222222222222222222222222222222222",
  RISK_EXPLAIN_PAY_TO: "0x3333333333333333333333333333333333333333",
  MONAD_TESTNET_RPC_URL: "https://testnet-rpc.monad.xyz",
  X402_FACILITATOR_URL: "https://x402-facilitator.molandak.org",
};

describe("loadServerConfig", () => {
  it("loads one low-budget buyer and three distinct service receivers", () => {
    const config = loadServerConfig(VALID_ENV);

    expect(config.buyer.maxBudgetUsdc).toBe("0.01");
    expect(config.services.map((service) => service.id)).toEqual([
      "source-lens",
      "quick-scan",
      "risk-explain",
    ]);
    expect(new Set(config.services.map((service) => service.payTo)).size).toBe(3);
    expect(config.siliconFlow).toBeNull();
  });

  it("loads SiliconFlow only when a key and an explicit model are configured", () => {
    const config = loadServerConfig({
      ...VALID_ENV,
      SILICONFLOW_API_KEY: "test-secret",
      SILICONFLOW_BASE_URL: "https://api.siliconflow.cn/v1/",
      SILICONFLOW_MODEL: "provider/frontier-model",
    });

    expect(config.siliconFlow).toEqual({
      apiKey: "test-secret",
      baseUrl: "https://api.siliconflow.cn/v1",
      model: "provider/frontier-model",
    });
  });

  it("rejects a partial SiliconFlow configuration", () => {
    expect(() =>
      loadServerConfig({
        ...VALID_ENV,
        SILICONFLOW_API_KEY: "test-secret",
      }),
    ).toThrow("配置了 SILICONFLOW_API_KEY 时必须同时配置 SILICONFLOW_MODEL");
  });

  it("rejects missing secrets without printing their values", () => {
    expect(() =>
      loadServerConfig({
        ...VALID_ENV,
        BUYER_PRIVATE_KEY: undefined,
      }),
    ).toThrow("缺少服务端配置：BUYER_PRIVATE_KEY");
  });

  it("rejects duplicate receivers before any payment", () => {
    expect(() =>
      loadServerConfig({
        ...VALID_ENV,
        QUICK_SCAN_PAY_TO: VALID_ENV.SOURCE_LENS_PAY_TO,
      }),
    ).toThrow("三个服务必须使用不同的收款地址");
  });

  it("rejects a buyer budget above the competition safety cap", () => {
    expect(() =>
      loadServerConfig({
        ...VALID_ENV,
        BUYER_MAX_BUDGET_USDC: "1",
      }),
    ).toThrow("Buyer 单任务预算上限必须在 0.003 到 0.05 USDC 之间");
  });
});
