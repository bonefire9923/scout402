import { HTTPFacilitatorClient } from "@x402/core/server";
import { NextRequest, NextResponse } from "next/server";

import { loadServerConfig, type ServiceConfig } from "@/lib/env";
import { scanPermissionRisks } from "@/lib/quick-scan";
import type { SourceLensResult } from "@/lib/source-lens";
import { createProtectedJsonRoute } from "@/lib/x402-server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

async function quickScanHandler(
  request: NextRequest,
  service: ServiceConfig,
): Promise<NextResponse<unknown>> {
  const sourceLens = (await request.json()) as Partial<SourceLensResult>;
  if (
    typeof sourceLens.address !== "string" ||
    !Array.isArray(sourceLens.sourceFiles) ||
    !Array.isArray(sourceLens.abi)
  ) {
    return NextResponse.json(
      { error: "QuickScan requires a SourceLens delivery" },
      { status: 400 },
    );
  }

  return NextResponse.json({
    serviceId: service.id,
    capability: service.capability,
    delivery: scanPermissionRisks({
      address: sourceLens.address,
      sourceFiles: sourceLens.sourceFiles,
      abi: sourceLens.abi,
    }),
    deliveredAt: new Date().toISOString(),
  });
}

export async function POST(request: NextRequest) {
  const config = loadServerConfig(process.env);
  const service = config.services.find(({ id }) => id === "quick-scan");
  if (!service) {
    throw new Error("QuickScan 服务配置缺失");
  }

  const protectedRoute = createProtectedJsonRoute({
    serviceId: service.id,
    description: "Scan verified Solidity source for privileged control signals",
    payTo: service.payTo,
    priceUsdc: service.priceUsdc,
    facilitator: new HTTPFacilitatorClient({
      url: config.facilitatorUrl,
    }),
    handler: (paidRequest) => quickScanHandler(paidRequest, service),
  });
  return protectedRoute(request);
}
