import { describe, expect, it, vi } from "vitest";

import { preflightScout402 } from "./preflight";

const BUYER = "0xc6C889b7668B9fa357E4DD2a9f4cBC92daEe8912";

describe("preflightScout402", () => {
  it("verifies the chain, buyer balances, and exact x402 support", async () => {
    const request = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      if (String(input).endsWith("/supported")) {
        return Response.json({
          kinds: [
            {
              network: "eip155:10143",
              scheme: "exact",
              x402Version: 2,
            },
          ],
        });
      }

      const body = JSON.parse(String(init?.body));
      if (body.method === "eth_chainId") {
        return Response.json({ jsonrpc: "2.0", id: body.id, result: "0x279f" });
      }
      if (body.method === "eth_getBalance") {
        return Response.json({
          jsonrpc: "2.0",
          id: body.id,
          result: "0x5f68e8131ecf80000",
        });
      }
      return Response.json({
        jsonrpc: "2.0",
        id: body.id,
        result: "0x1388",
      });
    });

    const result = await preflightScout402({
      buyerAddress: BUYER,
      facilitatorUrl: "https://facilitator.example",
      fetch: request as typeof fetch,
      requiredUsdcAtomic: "3000",
      rpcUrl: "https://rpc.example",
    });

    expect(result).toEqual({
      network: "eip155:10143",
      buyerAddress: BUYER,
      nativeBalanceWei: "110000000000000000000",
      usdcBalanceAtomic: "5000",
      requiredUsdcAtomic: "3000",
      facilitatorExactV2: true,
    });
  });

  it("stops before signing when Testnet USDC is insufficient", async () => {
    const request = async (input: RequestInfo | URL, init?: RequestInit) => {
      if (String(input).endsWith("/supported")) {
        return Response.json({
          kinds: [
            {
              network: "eip155:10143",
              scheme: "exact",
              x402Version: 2,
            },
          ],
        });
      }
      const body = JSON.parse(String(init?.body));
      const result =
        body.method === "eth_chainId"
          ? "0x279f"
          : body.method === "eth_getBalance"
            ? "0xde0b6b3a7640000"
            : "0x3e8";
      return Response.json({ jsonrpc: "2.0", id: body.id, result });
    };

    await expect(
      preflightScout402({
        buyerAddress: BUYER,
        facilitatorUrl: "https://facilitator.example",
        fetch: request as typeof fetch,
        requiredUsdcAtomic: "3000",
        rpcUrl: "https://rpc.example",
      }),
    ).rejects.toThrow("Testnet USDC 余额不足");
  });
});
