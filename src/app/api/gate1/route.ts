import {
  decodePaymentRequiredHeader,
  decodePaymentResponseHeader,
} from "@x402/core/http";
import { NextRequest, NextResponse } from "next/server";
import { privateKeyToAccount } from "viem/accounts";

import { createBuyerPaymentFetch } from "@/lib/buyer";
import { loadServerConfig } from "@/lib/env";
import {
  MONAD_TESTNET,
  assertMonadTestnetChainId,
} from "@/lib/network";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

interface RpcResponse {
  result?: string;
  error?: { message?: string };
}

export async function POST(request: NextRequest) {
  const startedAt = Date.now();
  const requestId = crypto.randomUUID();

  try {
    const config = loadServerConfig(process.env);
    const service = config.services.find(({ id }) => id === "source-lens");
    if (!service) {
      throw new Error("SourceLens 服务配置缺失");
    }

    const rpcResponse = await fetch(config.rpcUrl, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        jsonrpc: "2.0",
        id: requestId,
        method: "eth_chainId",
        params: [],
      }),
      cache: "no-store",
    });
    const rpcBody = (await rpcResponse.json()) as RpcResponse;
    if (!rpcResponse.ok || !rpcBody.result) {
      throw new Error(
        rpcBody.error?.message ?? "无法确认 Monad Testnet Chain ID",
      );
    }
    assertMonadTestnetChainId(rpcBody.result);

    const targetContract =
      request.nextUrl.searchParams.get("target") ??
      "0xd98bA903eD316fb0F3CCF8D4e840f1492618B9C4";
    const endpoint = new URL(
      "/api/services/source-lens",
      request.nextUrl.origin,
    );
    endpoint.searchParams.set("target", targetContract);

    let paymentRequiredHeader: string | null = null;
    const tracedFetch: typeof fetch = async (input, init) => {
      const response = await fetch(input, init);
      if (response.status === 402) {
        paymentRequiredHeader = response.headers.get("payment-required");
      }
      return response;
    };

    const paymentFetch = createBuyerPaymentFetch({
      privateKey: config.buyer.privateKey,
      expectedAtomicAmount: service.atomicAmount,
      expectedPayTo: service.payTo,
      fetch: tracedFetch,
    });

    const serviceResponse = await paymentFetch(endpoint, {
      headers: {
        accept: "application/json",
        "x-scout402-request-id": requestId,
      },
      cache: "no-store",
    });

    if (!serviceResponse.ok) {
      throw new Error(
        `SourceLens 付费调用失败：HTTP ${serviceResponse.status}`,
      );
    }

    const delivery = await serviceResponse.json();
    const settlementHeader =
      serviceResponse.headers.get("payment-response");
    if (!paymentRequiredHeader || !settlementHeader) {
      throw new Error("x402 响应缺少报价或结算证据");
    }

    const quote = decodePaymentRequiredHeader(paymentRequiredHeader);
    const settlement = decodePaymentResponseHeader(settlementHeader);
    const buyer = privateKeyToAccount(config.buyer.privateKey);

    return NextResponse.json({
      requestId,
      network: {
        name: "Monad Testnet",
        chainId: MONAD_TESTNET.chainId,
        caip2: MONAD_TESTNET.network,
      },
      buyerAddress: buyer.address,
      service: {
        id: service.id,
        capability: service.capability,
        quoted: quote.accepts[0],
      },
      settlement: {
        success: settlement.success,
        transactionHash: settlement.transaction,
        explorerUrl: `${MONAD_TESTNET.explorerUrl}/tx/${settlement.transaction}`,
      },
      delivery,
      elapsedMs: Date.now() - startedAt,
      timeline: [
        "network_verified",
        "service_requested",
        "payment_required",
        "quote_validated",
        "authorization_signed",
        "settled",
        "delivery_received",
      ],
    });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Gate 1 执行失败";
    return NextResponse.json(
      {
        requestId,
        error: message,
        elapsedMs: Date.now() - startedAt,
      },
      { status: 502 },
    );
  }
}
