import { NextRequest, NextResponse } from "next/server";
import { privateKeyToAccount } from "viem/accounts";

import { GET as sourceLensRoute } from "@/app/api/services/source-lens/route";
import { POST as quickScanRoute } from "@/app/api/services/quick-scan/route";
import { POST as riskExplainRoute } from "@/app/api/services/risk-explain/route";
import { loadServerConfig } from "@/lib/env";
import { createInternalServiceFetch } from "@/lib/internal-service-fetch";
import { runScout402Mission } from "@/lib/mission";
import { preflightScout402 } from "@/lib/preflight";
import { SiliconFlowClient } from "@/lib/siliconflow";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const DEFAULT_GOAL = "检查这个合约的权限、可控性与资金风险";
const DEFAULT_TARGET = "0xd98bA903eD316fb0F3CCF8D4e840f1492618B9C4";

type RunRequest = {
  goal?: unknown;
  maxBudgetUsdc?: unknown;
  targetContract?: unknown;
};

export async function POST(request: NextRequest) {
  const requestId = crypto.randomUUID();
  const startedAt = Date.now();

  try {
    const body = (await request.json()) as RunRequest;
    const goal =
      typeof body.goal === "string" ? body.goal.trim() : DEFAULT_GOAL;
    const targetContract =
      typeof body.targetContract === "string"
        ? body.targetContract.trim()
        : DEFAULT_TARGET;
    const config = loadServerConfig(process.env);
    const maxBudgetUsdc =
      typeof body.maxBudgetUsdc === "string"
        ? body.maxBudgetUsdc
        : config.buyer.maxBudgetUsdc;
    if (Number(maxBudgetUsdc) > Number(config.buyer.maxBudgetUsdc)) {
      throw new Error("任务预算超过 Buyer 的服务端安全上限");
    }

    const buyer = privateKeyToAccount(config.buyer.privateKey);
    if (
      buyer.address.toLowerCase() !==
      config.buyer.expectedAddress.toLowerCase()
    ) {
      throw new Error(
        `Buyer 签名地址不匹配：期望 ${config.buyer.expectedAddress}，实际 ${buyer.address}`,
      );
    }

    const requiredUsdcAtomic = config.services
      .reduce((sum, service) => sum + BigInt(service.atomicAmount), 0n)
      .toString();
    const preflight = await preflightScout402({
      buyerAddress: buyer.address,
      facilitatorUrl: config.facilitatorUrl,
      requiredUsdcAtomic,
      rpcUrl: config.rpcUrl,
    });
    const plannerClient = config.siliconFlow
      ? new SiliconFlowClient(config.siliconFlow)
      : undefined;
    const internalServiceFetch = createInternalServiceFetch({
      sourceLens: sourceLensRoute,
      quickScan: quickScanRoute,
      riskExplain: riskExplainRoute,
    });
    const mission = await runScout402Mission({
      fetch: internalServiceFetch,
      goal,
      maxBudgetUsdc,
      origin:
        process.env.SCOUT402_INTERNAL_ORIGIN?.trim() ||
        request.nextUrl.origin,
      plannerClient,
      privateKey: config.buyer.privateKey,
      requestId,
      services: config.services,
      targetContract,
    });

    return NextResponse.json({
      requestId,
      buyerAddress: buyer.address,
      preflight,
      ...mission,
      elapsedMs: Date.now() - startedAt,
    });
  } catch (error) {
    return NextResponse.json(
      {
        requestId,
        error:
          error instanceof Error
            ? error.message
            : "Scout402 任务执行失败",
        elapsedMs: Date.now() - startedAt,
      },
      { status: 502 },
    );
  }
}
