import { encodeFunctionData } from "viem";

import { assertMonadTestnetChainId, MONAD_TESTNET } from "./network";

type RpcResponse = {
  result?: string;
  error?: { message?: string };
};

type FacilitatorSupportedResponse = {
  kinds?: Array<{
    network?: string;
    scheme?: string;
    x402Version?: number;
  }>;
};

export interface Scout402PreflightOptions {
  buyerAddress: `0x${string}`;
  facilitatorUrl: string;
  fetch?: typeof fetch;
  requiredUsdcAtomic: string;
  rpcUrl: string;
}

const BALANCE_OF_ABI = [
  {
    type: "function",
    name: "balanceOf",
    stateMutability: "view",
    inputs: [{ name: "account", type: "address" }],
    outputs: [{ name: "balance", type: "uint256" }],
  },
] as const;

export async function preflightScout402(
  options: Scout402PreflightOptions,
) {
  const request = options.fetch ?? fetch;
  const balanceData = encodeFunctionData({
    abi: BALANCE_OF_ABI,
    functionName: "balanceOf",
    args: [options.buyerAddress],
  });

  const [chainIdHex, nativeBalanceHex, usdcBalanceHex, supportedResponse] =
    await Promise.all([
      rpcCall(request, options.rpcUrl, "eth_chainId", []),
      rpcCall(request, options.rpcUrl, "eth_getBalance", [
        options.buyerAddress,
        "latest",
      ]),
      rpcCall(request, options.rpcUrl, "eth_call", [
        {
          to: MONAD_TESTNET.usdc,
          data: balanceData,
        },
        "latest",
      ]),
      request(
        `${options.facilitatorUrl.replace(/\/+$/, "")}/supported`,
        { cache: "no-store" },
      ),
    ]);

  assertMonadTestnetChainId(chainIdHex);
  if (!supportedResponse.ok) {
    throw new Error(
      `无法验证 x402 Facilitator：HTTP ${supportedResponse.status}`,
    );
  }

  const supported =
    (await supportedResponse.json()) as FacilitatorSupportedResponse;
  const facilitatorExactV2 = Boolean(
    supported.kinds?.some(
      (kind) =>
        kind.network === MONAD_TESTNET.network &&
        kind.scheme === "exact" &&
        kind.x402Version === 2,
    ),
  );
  if (!facilitatorExactV2) {
    throw new Error("Facilitator 不支持 Monad Testnet x402 exact v2");
  }

  const nativeBalance = BigInt(nativeBalanceHex);
  if (nativeBalance <= 0n) {
    throw new Error("Buyer 没有 Testnet MON，停止签名");
  }

  const usdcBalance = BigInt(usdcBalanceHex);
  const requiredUsdc = BigInt(options.requiredUsdcAtomic);
  if (usdcBalance < requiredUsdc) {
    throw new Error(
      `Testnet USDC 余额不足：需要 ${requiredUsdc}，当前 ${usdcBalance}`,
    );
  }

  return {
    network: MONAD_TESTNET.network,
    buyerAddress: options.buyerAddress,
    nativeBalanceWei: nativeBalance.toString(),
    usdcBalanceAtomic: usdcBalance.toString(),
    requiredUsdcAtomic: requiredUsdc.toString(),
    facilitatorExactV2,
  };
}

async function rpcCall(
  request: typeof fetch,
  rpcUrl: string,
  method: string,
  params: unknown[],
): Promise<string> {
  const response = await request(rpcUrl, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      jsonrpc: "2.0",
      id: crypto.randomUUID(),
      method,
      params,
    }),
    cache: "no-store",
  });
  const payload = (await response.json()) as RpcResponse;
  if (!response.ok || !payload.result) {
    throw new Error(
      payload.error?.message ?? `${method} RPC 调用失败：HTTP ${response.status}`,
    );
  }
  return payload.result;
}
