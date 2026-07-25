import {
  decodePaymentRequiredHeader,
  decodePaymentResponseHeader,
} from "@x402/core/http";

import type { ServiceConfig } from "./env";
import { createBuyerPaymentFetch } from "./buyer";

type ExecutePaidJsonCallOptions = {
  endpoint: string | URL;
  fetch?: typeof fetch;
  init?: RequestInit;
  privateKey: `0x${string}`;
  requestId: string;
  service: ServiceConfig;
};

export async function executePaidJsonCall<T = unknown>(
  options: ExecutePaidJsonCallOptions,
) {
  const startedAt = Date.now();
  let paymentRequiredHeader: string | null = null;
  const x402Trace: string[] = [];
  const baseFetch = options.fetch ?? fetch;
  const tracedFetch: typeof fetch = async (input, init) => {
    const requestHeaders =
      input instanceof Request
        ? input.headers
        : new Headers(init?.headers);
    const isSigned =
      requestHeaders.has("payment-signature") ||
      requestHeaders.has("x-payment");
    const response = await baseFetch(input, init);
    if (response.status === 402) {
      paymentRequiredHeader = response.headers.get("payment-required");
      let reason: string | undefined;
      if (paymentRequiredHeader) {
        try {
          reason = decodePaymentRequiredHeader(paymentRequiredHeader).error;
        } catch {
          reason = "unreadable payment-required";
        }
      }
      x402Trace.push(
        `${isSigned ? "signed" : "unsigned"} 402${
          reason ? ` ${reason}` : ""
        }`,
      );
    }
    return response;
  };

  const paymentFetch = createBuyerPaymentFetch({
    privateKey: options.privateKey,
    expectedAtomicAmount: options.service.atomicAmount,
    expectedPayTo: options.service.payTo,
    fetch: tracedFetch,
  });
  const headers = new Headers(options.init?.headers);
  headers.set("accept", "application/json");
  headers.set("x-scout402-request-id", options.requestId);

  const requestInit = {
    ...options.init,
    headers,
    cache: "no-store",
  } satisfies RequestInit;
  let response = await paymentFetch(options.endpoint, requestInit);
  if (response.status === 402) {
    response = await paymentFetch(options.endpoint, requestInit);
  }

  if (!response.ok) {
    const paymentError = paymentRequiredHeader
      ? decodePaymentRequiredHeader(paymentRequiredHeader).error
      : undefined;
    throw new Error(
      `${options.service.name} paid call failed with HTTP ${response.status}${
        paymentError ? `: ${paymentError}` : ""
      } (x402 trace: ${x402Trace.join(" -> ")})`,
    );
  }

  const settlementHeader = response.headers.get("payment-response");
  if (!paymentRequiredHeader || !settlementHeader) {
    throw new Error(
      `${options.service.name} response is missing x402 quote or settlement evidence`,
    );
  }

  const quote = decodePaymentRequiredHeader(paymentRequiredHeader);
  const quotedRequirement = quote.accepts[0];
  if (!quotedRequirement) {
    throw new Error(`${options.service.name} returned no accepted x402 quote`);
  }

  const settlement = decodePaymentResponseHeader(settlementHeader);

  return {
    service: {
      id: options.service.id,
      name: options.service.name,
      capability: options.service.capability,
      priceUsdc: options.service.priceUsdc,
    },
    quote: quotedRequirement,
    settlement: {
      success: settlement.success,
      transactionHash: settlement.transaction,
      network: settlement.network,
    },
    delivery: (await response.json()) as T,
    elapsedMs: Date.now() - startedAt,
  };
}

export type PaidJsonCallResult<T = unknown> = Awaited<
  ReturnType<typeof executePaidJsonCall<T>>
>;
