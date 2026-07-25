import type {
  SelectPaymentRequirements,
} from "@x402/core/client";
import type { PaymentRequirements } from "@x402/core/types";

import { validatePaymentRequirement } from "./network";

export function createPaymentRequirementsSelector(expected: {
  expectedAtomicAmount: string;
  expectedPayTo: string;
}): SelectPaymentRequirements {
  return (version: number, requirements: PaymentRequirements[]) => {
    if (version !== 2) {
      throw new Error("只允许 x402 v2 支付");
    }

    if (requirements.length !== 1) {
      throw new Error("服务没有返回可用的 x402 报价");
    }

    const requirement = requirements[0];
    validatePaymentRequirement(
      {
        scheme: requirement.scheme,
        network: requirement.network,
        asset: requirement.asset,
        amount: requirement.amount,
        payTo: requirement.payTo,
      },
      expected,
    );

    return requirement;
  };
}
