import {
  type FacilitatorClient,
  x402ResourceServer,
} from "@x402/core/server";
import { ExactEvmScheme } from "@x402/evm/exact/server";
import { withX402 } from "@x402/next";
import type { NextRequest, NextResponse } from "next/server";

import { MONAD_TESTNET } from "./network";

interface ProtectedJsonRouteOptions<T> {
  serviceId: string;
  description: string;
  payTo: `0x${string}`;
  priceUsdc: string;
  facilitator: FacilitatorClient;
  handler: (request: NextRequest) => Promise<NextResponse<T>>;
}

export function createProtectedJsonRoute<T>(
  options: ProtectedJsonRouteOptions<T>,
): (request: NextRequest) => Promise<NextResponse<T>> {
  const exactScheme = new ExactEvmScheme();
  exactScheme.registerMoneyParser(async (amount, network) => {
    if (network !== MONAD_TESTNET.network) {
      return null;
    }

    return {
      amount: Math.round(amount * 1_000_000).toString(),
      asset: MONAD_TESTNET.usdc,
      extra: {
        name: "USDC",
        version: "2",
      },
    };
  });

  const server = new x402ResourceServer(options.facilitator).register(
    MONAD_TESTNET.network,
    exactScheme,
  );

  return withX402(
    options.handler,
    {
      accepts: {
        scheme: "exact",
        network: MONAD_TESTNET.network,
        payTo: options.payTo,
        price: `$${options.priceUsdc}`,
      },
      resource: `/api/services/${options.serviceId}`,
      description: options.description,
      mimeType: "application/json",
      serviceName: options.serviceId,
      unpaidResponseBody: () => ({
        contentType: "application/json",
        body: {
          error: "PAYMENT_REQUIRED",
          serviceId: options.serviceId,
        },
      }),
    },
    server,
  );
}
