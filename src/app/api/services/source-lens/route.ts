import { HTTPFacilitatorClient } from "@x402/core/server";
import { NextRequest, NextResponse } from "next/server";

import {
  loadServerConfig,
  type ServerConfig,
  type ServiceConfig,
} from "@/lib/env";
import { inspectContractSource } from "@/lib/source-lens";
import { createProtectedJsonRoute } from "@/lib/x402-server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

async function sourceLensHandler(
  request: NextRequest,
  config: ServerConfig,
  service: ServiceConfig,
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

export async function GET(request: NextRequest) {
  const config = loadServerConfig(process.env);
  const service = config.services.find(({ id }) => id === "source-lens");
  if (!service) {
    throw new Error("SourceLens 服务配置缺失");
  }

  const protectedRoute = createProtectedJsonRoute({
    serviceId: service.id,
    description: "Fetch verified Monad contract source and ABI",
    payTo: service.payTo,
    priceUsdc: service.priceUsdc,
    facilitator: new HTTPFacilitatorClient({
      url: config.facilitatorUrl,
    }),
    handler: (paidRequest) =>
      sourceLensHandler(paidRequest, config, service),
  });
  return protectedRoute(request);
}
