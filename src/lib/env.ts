import { MONAD_TESTNET } from "./network";

type PrivateKey = `0x${string}`;
type Address = `0x${string}`;

export interface ServiceConfig {
  id: "source-lens" | "quick-scan" | "risk-explain";
  name: string;
  capability:
    | "contract-source"
    | "permission-scan"
    | "risk-explanation";
  payTo: Address;
  priceUsdc: "0.001";
  atomicAmount: "1000";
}

export interface ServerConfig {
  buyer: {
    privateKey: PrivateKey;
    maxBudgetUsdc: string;
    expectedAddress: Address;
  };
  services: ServiceConfig[];
  rpcUrl: string;
  facilitatorUrl: string;
  siliconFlow: {
    apiKey: string;
    baseUrl: string;
    model: string;
  } | null;
}

const ADDRESS = /^0x[a-fA-F0-9]{40}$/;
const PRIVATE_KEY = /^0x[a-fA-F0-9]{64}$/;

function requireValue(
  env: Record<string, string | undefined>,
  name: string,
): string {
  const value = env[name]?.trim();
  if (!value) {
    throw new Error(`缺少服务端配置：${name}`);
  }
  return value;
}

function requireAddress(
  env: Record<string, string | undefined>,
  name: string,
): Address {
  const value = requireValue(env, name);
  if (!ADDRESS.test(value)) {
    throw new Error(`服务端配置不是有效 EVM 地址：${name}`);
  }
  return value as Address;
}

export function loadServerConfig(
  env: Record<string, string | undefined>,
): ServerConfig {
  const privateKey = requireValue(env, "BUYER_PRIVATE_KEY");
  if (!PRIVATE_KEY.test(privateKey)) {
    throw new Error("BUYER_PRIVATE_KEY 格式无效");
  }

  const maxBudgetUsdc = requireValue(env, "BUYER_MAX_BUDGET_USDC");
  const maxBudget = Number(maxBudgetUsdc);
  if (!Number.isFinite(maxBudget) || maxBudget < 0.003 || maxBudget > 0.05) {
    throw new Error(
      "Buyer 单任务预算上限必须在 0.003 到 0.05 USDC 之间",
    );
  }

  const services: ServiceConfig[] = [
    {
      id: "source-lens",
      name: "SourceLens",
      capability: "contract-source",
      payTo: requireAddress(env, "SOURCE_LENS_PAY_TO"),
      priceUsdc: "0.001",
      atomicAmount: "1000",
    },
    {
      id: "quick-scan",
      name: "QuickScan",
      capability: "permission-scan",
      payTo: requireAddress(env, "QUICK_SCAN_PAY_TO"),
      priceUsdc: "0.001",
      atomicAmount: "1000",
    },
    {
      id: "risk-explain",
      name: "RiskExplain",
      capability: "risk-explanation",
      payTo: requireAddress(env, "RISK_EXPLAIN_PAY_TO"),
      priceUsdc: "0.001",
      atomicAmount: "1000",
    },
  ];

  const uniqueReceivers = new Set(
    services.map((service) => service.payTo.toLowerCase()),
  );
  if (uniqueReceivers.size !== services.length) {
    throw new Error("三个服务必须使用不同的收款地址");
  }

  const siliconFlowApiKey = env.SILICONFLOW_API_KEY?.trim();
  const siliconFlowModel = env.SILICONFLOW_MODEL?.trim();
  if (siliconFlowApiKey && !siliconFlowModel) {
    throw new Error(
      "配置了 SILICONFLOW_API_KEY 时必须同时配置 SILICONFLOW_MODEL",
    );
  }
  if (!siliconFlowApiKey && siliconFlowModel) {
    throw new Error(
      "配置了 SILICONFLOW_MODEL 时必须同时配置 SILICONFLOW_API_KEY",
    );
  }

  return {
    buyer: {
      privateKey: privateKey as PrivateKey,
      maxBudgetUsdc,
      expectedAddress: requireAddress(env, "BUYER_EXPECTED_ADDRESS"),
    },
    services,
    rpcUrl: env.MONAD_TESTNET_RPC_URL ?? MONAD_TESTNET.rpcUrl,
    facilitatorUrl:
      env.X402_FACILITATOR_URL ?? MONAD_TESTNET.facilitatorUrl,
    siliconFlow:
      siliconFlowApiKey && siliconFlowModel
        ? {
            apiKey: siliconFlowApiKey,
            baseUrl: (
              env.SILICONFLOW_BASE_URL ??
              "https://api.siliconflow.cn/v1"
            ).replace(/\/+$/, ""),
            model: siliconFlowModel,
          }
        : null,
  };
}
