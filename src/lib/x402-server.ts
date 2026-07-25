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

type PaymentAuthorizationSummary = {
  from?: unknown;
  to?: unknown;
  value?: unknown;
  validAfter?: unknown;
  validBefore?: unknown;
};

function summarizeAuthorization(paymentPayload: unknown) {
  const payload =
    paymentPayload && typeof paymentPayload === "object"
      ? (paymentPayload as { payload?: unknown }).payload
      : null;
  const authorization =
    payload && typeof payload === "object"
      ? (payload as { authorization?: unknown }).authorization
      : null;

  if (!authorization || typeof authorization !== "object") {
    return null;
  }

  const summary = authorization as PaymentAuthorizationSummary;
  return {
    from: summary.from,
    to: summary.to,
    value: summary.value,
    validAfter: summary.validAfter,
    validBefore: summary.validBefore,
  };
}

function summarizeError(error: unknown) {
  if (!(error instanceof Error)) {
    return {
      errorName: "UnknownError",
      errorMessage: String(error),
    };
  }

  const status =
    "status" in error && typeof error.status === "number"
      ? error.status
      : undefined;
  return {
    errorName: error.name,
    errorMessage: error.message,
    status,
  };
}

function createTracedFacilitator(
  serviceId: string,
  facilitator: FacilitatorClient,
): FacilitatorClient {
  return {
    getSupported() {
      return facilitator.getSupported();
    },
    async verify(paymentPayload, paymentRequirements) {
      const startedAt = Date.now();
      const context = {
        serviceId,
        phase: "verify",
        x402Version: paymentPayload.x402Version,
        scheme: paymentRequirements.scheme,
        network: paymentRequirements.network,
        amount: paymentRequirements.amount,
        asset: paymentRequirements.asset,
        payTo: paymentRequirements.payTo,
        authorization: summarizeAuthorization(paymentPayload),
      };

      try {
        const result = await facilitator.verify(
          paymentPayload,
          paymentRequirements,
        );
        console.info("[scout402-facilitator]", {
          ...context,
          outcome: result.isValid ? "valid" : "invalid",
          invalidReason: result.invalidReason,
          durationMs: Date.now() - startedAt,
        });
        return result;
      } catch (error) {
        console.error("[scout402-facilitator]", {
          ...context,
          outcome: "error",
          ...summarizeError(error),
          durationMs: Date.now() - startedAt,
        });
        throw error;
      }
    },
    async settle(paymentPayload, paymentRequirements) {
      const startedAt = Date.now();
      const context = {
        serviceId,
        phase: "settle",
        x402Version: paymentPayload.x402Version,
        scheme: paymentRequirements.scheme,
        network: paymentRequirements.network,
        amount: paymentRequirements.amount,
        asset: paymentRequirements.asset,
        payTo: paymentRequirements.payTo,
        authorization: summarizeAuthorization(paymentPayload),
      };

      try {
        const result = await facilitator.settle(
          paymentPayload,
          paymentRequirements,
        );
        console.info("[scout402-facilitator]", {
          ...context,
          outcome: result.success ? "success" : "failed",
          errorReason: result.errorReason,
          transaction: result.transaction,
          durationMs: Date.now() - startedAt,
        });
        return result;
      } catch (error) {
        console.error("[scout402-facilitator]", {
          ...context,
          outcome: "error",
          ...summarizeError(error),
          durationMs: Date.now() - startedAt,
        });
        throw error;
      }
    },
  };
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

  const server = new x402ResourceServer(
    createTracedFacilitator(options.serviceId, options.facilitator),
  ).register(MONAD_TESTNET.network, exactScheme);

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
