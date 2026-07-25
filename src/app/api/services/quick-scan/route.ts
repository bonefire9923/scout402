import { HTTPFacilitatorClient } from "@x402/core/server";
import { NextRequest, NextResponse } from "next/server";

import { loadServerConfig } from "@/lib/env";
import { scanPermissionRisks } from "@/lib/quick-scan";
import type { SourceLensResult } from "@/lib/source-lens";
import { createProtectedJsonRoute } from "@/lib/x402-server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const config = loadServerConfig(process.env);
const service =
  config.services.find(({ id }) => id === "quick-scan") ??
  (() => {
    throw new Error("QuickScan 服务配置缺失");
  })();

const facilitator = new HTTPFacilitatorClient({
  url: config.facilitatorUrl,
});

async function quickScanHandler(
  request: NextRequest,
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

export const POST = createProtectedJsonRoute({
  serviceId: service.id,
  description: "Scan verified Solidity source for privileged control signals",
  payTo: service.payTo,
  priceUsdc: service.priceUsdc,
  facilitator,
  handler: quickScanHandler,
});
