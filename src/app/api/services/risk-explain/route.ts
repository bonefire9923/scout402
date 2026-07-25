import { HTTPFacilitatorClient } from "@x402/core/server";
import { NextRequest, NextResponse } from "next/server";

import { enhanceRiskReportWithAi } from "@/lib/ai-risk-report";
import {
  loadServerConfig,
  type ServerConfig,
  type ServiceConfig,
} from "@/lib/env";
import type { QuickScanResult } from "@/lib/quick-scan";
import { explainRiskReport } from "@/lib/risk-explain";
import { SiliconFlowClient } from "@/lib/siliconflow";
import { createProtectedJsonRoute } from "@/lib/x402-server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type RiskExplainRequest = {
  address?: unknown;
  verificationStatus?: unknown;
  sourceFileCount?: unknown;
  quickScan?: Partial<QuickScanResult>;
};

async function riskExplainHandler(
  request: NextRequest,
  config: ServerConfig,
  service: ServiceConfig,
): Promise<NextResponse<unknown>> {
  const input = (await request.json()) as RiskExplainRequest;
  if (
    typeof input.address !== "string" ||
    typeof input.verificationStatus !== "string" ||
    typeof input.sourceFileCount !== "number" ||
    !Array.isArray(input.quickScan?.signals) ||
    typeof input.quickScan?.engine !== "string" ||
    typeof input.quickScan?.summary?.total !== "number"
  ) {
    return NextResponse.json(
      { error: "RiskExplain requires SourceLens facts and a QuickScan delivery" },
      { status: 400 },
    );
  }

  const deterministicReport = explainRiskReport({
    address: input.address,
    verificationStatus: input.verificationStatus,
    sourceFileCount: input.sourceFileCount,
    quickScan: input.quickScan as QuickScanResult,
  });
  const delivery = config.siliconFlow
    ? await enhanceRiskReportWithAi(
        deterministicReport,
        new SiliconFlowClient(config.siliconFlow),
      )
    : deterministicReport;

  return NextResponse.json({
    serviceId: service.id,
    capability: service.capability,
    delivery,
    deliveredAt: new Date().toISOString(),
  });
}

export async function POST(request: NextRequest) {
  const config = loadServerConfig(process.env);
  const service = config.services.find(({ id }) => id === "risk-explain");
  if (!service) {
    throw new Error("RiskExplain 服务配置缺失");
  }

  const protectedRoute = createProtectedJsonRoute({
    serviceId: service.id,
    description: "Turn explainable contract signals into a decision-ready report",
    payTo: service.payTo,
    priceUsdc: service.priceUsdc,
    facilitator: new HTTPFacilitatorClient({
      url: config.facilitatorUrl,
    }),
    handler: (paidRequest) =>
      riskExplainHandler(paidRequest, config, service),
  });
  return protectedRoute(request);
}
