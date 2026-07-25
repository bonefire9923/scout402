export const MONAD_TESTNET = {
  chainId: 10143,
  chainIdHex: "0x279f",
  network: "eip155:10143",
  rpcUrl: "https://testnet-rpc.monad.xyz",
  facilitatorUrl: "https://x402-facilitator.molandak.org",
  explorerUrl: "https://testnet.monadscan.com",
  usdc: "0x534b2f3A21130d7a60830c2Df862319e593943A3",
} as const;

export function assertMonadTestnetChainId(chainId: number | string): void {
  const normalized =
    typeof chainId === "number"
      ? chainId
      : chainId.startsWith("eip155:")
        ? Number(chainId.slice("eip155:".length))
        : Number(chainId);

  if (normalized !== MONAD_TESTNET.chainId) {
    throw new Error(
      "网络不匹配：Scout402 只允许 Monad Testnet (10143)",
    );
  }
}

export interface PaymentRequirement {
  scheme: string;
  network: string;
  asset: string;
  amount: string;
  payTo: string;
}

export function validatePaymentRequirement(
  requirement: PaymentRequirement,
  expected: {
    expectedAtomicAmount: string;
    expectedPayTo: string;
  },
): void {
  if (requirement.scheme !== "exact") {
    throw new Error("402 支付模式不是 exact");
  }

  if (requirement.network !== MONAD_TESTNET.network) {
    throw new Error("402 网络与 Monad Testnet 不匹配");
  }

  if (requirement.asset.toLowerCase() !== MONAD_TESTNET.usdc.toLowerCase()) {
    throw new Error("402 资产不是锁定的 Testnet USDC");
  }

  if (requirement.amount !== expected.expectedAtomicAmount) {
    throw new Error("402 报价与服务目录不一致");
  }

  if (
    requirement.payTo.toLowerCase() !== expected.expectedPayTo.toLowerCase()
  ) {
    throw new Error("402 收款地址与服务目录不一致");
  }
}
