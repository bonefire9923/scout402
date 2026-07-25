import {
  planContractRiskReviewWithAi,
  type AiPlannerClient,
} from "./agent-planner";
import type { ServiceConfig } from "./env";
import { MONAD_TESTNET } from "./network";
import { executePaidJsonCall } from "./paid-service";
import { planContractRiskReview } from "./planner";
import type { QuickScanResult } from "./quick-scan";
import type { RiskExplainResult } from "./risk-explain";
import type { SourceLensResult } from "./source-lens";

type PaidCallOptions = {
  endpoint: string | URL;
  fetch?: typeof fetch;
  init?: RequestInit;
  privateKey: `0x${string}`;
  requestId: string;
  service: ServiceConfig;
};

type PaidCallResult = {
  service: {
    id: string;
    name: string;
    capability: string;
    priceUsdc: string;
  };
  quote: {
    asset: string;
    amount: string;
    network: string;
    payTo: string;
  };
  settlement: {
    success: boolean;
    transactionHash: string;
    network: string;
  };
  delivery: unknown;
  elapsedMs: number;
};

type PaidExecutor = (options: PaidCallOptions) => Promise<PaidCallResult>;

export interface RunScout402MissionOptions {
  execute?: PaidExecutor;
  fetch?: typeof fetch;
  plannerClient?: AiPlannerClient;
  goal: string;
  maxBudgetUsdc: string;
  origin: string;
  privateKey: `0x${string}`;
  requestId: string;
  services: ServiceConfig[];
  targetContract: string;
}

export interface MissionPaymentReceipt {
  serviceId: string;
  serviceName: string;
  capability: string;
  amountUsdc: string;
  asset: string;
  network: string;
  payTo: string;
  success: boolean;
  transactionHash: string;
  explorerUrl: string;
}

export interface MissionTimelineEvent {
  event:
    | "plan_created"
    | "source_lens_settled"
    | "quick_scan_settled"
    | "risk_explain_settled"
    | "mission_completed";
  elapsedMs: number;
}

export async function runScout402Mission(
  options: RunScout402MissionOptions,
) {
  const startedAt = Date.now();
  const timeline: MissionTimelineEvent[] = [];
  const deterministicPlanInput = {
    goal: options.goal,
    maxBudgetUsdc: options.maxBudgetUsdc,
    targetContract: options.targetContract,
  };
  const planning = options.plannerClient
    ? await planContractRiskReviewWithAi(
        deterministicPlanInput,
        options.plannerClient,
      )
    : null;
  const plan =
    planning?.plan ?? planContractRiskReview(deterministicPlanInput);
  timeline.push({ event: "plan_created", elapsedMs: Date.now() - startedAt });

  const execute = options.execute ?? executePaidJsonCall;
  const services = new Map(
    options.services.map((service) => [service.id, service]),
  );
  const sourceLensService = requireService(services, "source-lens");
  const quickScanService = requireService(services, "quick-scan");
  const riskExplainService = requireService(services, "risk-explain");

  const sourceLensEndpoint = new URL(
    "/api/services/source-lens",
    options.origin,
  );
  sourceLensEndpoint.searchParams.set("target", options.targetContract);
  const sourceLensCall = await execute({
    endpoint: sourceLensEndpoint,
    fetch: options.fetch,
    privateKey: options.privateKey,
    requestId: `${options.requestId}:source-lens`,
    service: sourceLensService,
  });
  const sourceLensDelivery =
    unwrapDelivery<SourceLensResult>(sourceLensCall);
  timeline.push({
    event: "source_lens_settled",
    elapsedMs: Date.now() - startedAt,
  });

  const quickScanCall = await execute({
    endpoint: new URL("/api/services/quick-scan", options.origin),
    fetch: options.fetch,
    init: jsonRequest(sourceLensDelivery),
    privateKey: options.privateKey,
    requestId: `${options.requestId}:quick-scan`,
    service: quickScanService,
  });
  const quickScanDelivery = unwrapDelivery<QuickScanResult>(quickScanCall);
  timeline.push({
    event: "quick_scan_settled",
    elapsedMs: Date.now() - startedAt,
  });

  const riskExplainCall = await execute({
    endpoint: new URL("/api/services/risk-explain", options.origin),
    fetch: options.fetch,
    init: jsonRequest({
      address: sourceLensDelivery.address,
      verificationStatus: sourceLensDelivery.verificationStatus,
      sourceFileCount: sourceLensDelivery.sourceFileCount,
      quickScan: quickScanDelivery,
    }),
    privateKey: options.privateKey,
    requestId: `${options.requestId}:risk-explain`,
    service: riskExplainService,
  });
  const finalReport = unwrapDelivery<RiskExplainResult>(riskExplainCall);
  timeline.push({
    event: "risk_explain_settled",
    elapsedMs: Date.now() - startedAt,
  });

  const calls = [sourceLensCall, quickScanCall, riskExplainCall];
  const totalSpendUsdc = calls
    .reduce((sum, call) => sum + Number(call.service.priceUsdc), 0)
    .toFixed(3);
  const paymentReceipts = calls.map(toPaymentReceipt);

  timeline.push({
    event: "mission_completed",
    elapsedMs: Date.now() - startedAt,
  });

  return {
    plan,
    planning: planning
      ? {
          mode: planning.mode,
          model: planning.model,
          reasoning: planning.reasoning,
          ...("warning" in planning
            ? { warning: planning.warning }
            : {}),
        }
      : {
          mode: "deterministic" as const,
          model: null,
          reasoning: [],
        },
    totalSpendUsdc,
    paymentReceipts,
    deliveries: {
      sourceLens: sourceLensDelivery,
      quickScan: quickScanDelivery,
    },
    finalReport,
    timeline,
  };
}

function requireService(
  services: Map<string, ServiceConfig>,
  id: ServiceConfig["id"],
): ServiceConfig {
  const service = services.get(id);
  if (!service) {
    throw new Error(`服务目录缺少 ${id}`);
  }
  return service;
}

function jsonRequest(body: unknown): RequestInit {
  return {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  };
}

function unwrapDelivery<T>(result: PaidCallResult): T {
  const envelope = result.delivery as { delivery?: T };
  if (!envelope?.delivery) {
    throw new Error(`${result.service.name} 没有返回有效交付物`);
  }
  return envelope.delivery;
}

function toPaymentReceipt(
  result: PaidCallResult,
): MissionPaymentReceipt {
  return {
    serviceId: result.service.id,
    serviceName: result.service.name,
    capability: result.service.capability,
    amountUsdc: result.service.priceUsdc,
    asset: result.quote.asset,
    network: result.settlement.network,
    payTo: result.quote.payTo,
    success: result.settlement.success,
    transactionHash: result.settlement.transactionHash,
    explorerUrl: `${MONAD_TESTNET.explorerUrl}/tx/${result.settlement.transactionHash}`,
  };
}
