import { x402Client } from "@x402/core/client";
import { ExactEvmScheme } from "@x402/evm/exact/client";
import { wrapFetchWithPayment } from "@x402/fetch";
import { privateKeyToAccount } from "viem/accounts";

import { MONAD_TESTNET } from "./network";
import { createPaymentRequirementsSelector } from "./x402-client";

interface BuyerPaymentFetchOptions {
  privateKey: `0x${string}`;
  expectedAtomicAmount: string;
  expectedPayTo: `0x${string}`;
  fetch: typeof globalThis.fetch;
}

export function createBuyerPaymentFetch(
  options: BuyerPaymentFetchOptions,
): typeof globalThis.fetch {
  const account = privateKeyToAccount(options.privateKey);
  const client = new x402Client(
    createPaymentRequirementsSelector({
      expectedAtomicAmount: options.expectedAtomicAmount,
      expectedPayTo: options.expectedPayTo,
    }),
  ).register(MONAD_TESTNET.network, new ExactEvmScheme(account));

  return wrapFetchWithPayment(options.fetch, client);
}
