import { HTTPFacilitatorClient } from "@x402/core/server";
import { NextRequest, NextResponse } from "next/server";

import { loadServerConfig } from "@/lib/env";
import { inspectContractSource } from "@/lib/source-lens";
import { createProtectedJsonRoute } from "@/lib/x402-server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const config = loadServerConfig(process.env);
const service =
  config.services.find(({ id }) => id === "source-lens") ??
  (() => {
    throw new Error("SourceLens 服务配置缺失");
  })();

const facilitator = new HTTPFacilitatorClient({
  url: config.facilitatorUrl,
});

async function sourceLensHandler(
  request: NextRequest,
): Promise<NextResponse<unknown>> {
  const targetContract = request.nextUrl.searchParams.get("target");
  if (!targetContract) {
    return NextResponse.json(
      { error: "SourceLens requires a target contract address" },
      { status: 400 },
    );
  }

  const delivery = await inspectContractSource(targetContract, {
    rpcUrl: config.rpcUrl,
  });

  return NextResponse.json({
    serviceId: service.id,
    capability: service.capability,
    targetContract,
    delivery,
    deliveredAt: new Date().toISOString(),
  });
}

export const GET = createProtectedJsonRoute({
  serviceId: service.id,
  description: "Fetch verified Monad contract source and ABI",
  payTo: service.payTo,
  priceUsdc: service.priceUsdc,
  facilitator,
  handler: sourceLensHandler,
});
