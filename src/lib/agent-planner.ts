import {
  planContractRiskReview,
  type ContractRiskPlan,
} from "./planner";
import type { JsonCompletionClient } from "./siliconflow";

type CapabilityId =
  | "contract-source"
  | "permission-scan"
  | "risk-explanation";

type PlannerInput = {
  goal: string;
  maxBudgetUsdc: string;
  targetContract: string;
};

type PlannerReasoning = {
  capabilityId: CapabilityId;
  rationale: string;
};

type AiPlannerResponse = {
  goalSummary: string;
  reasoning: PlannerReasoning[];
};

export type AiPlannerClient = JsonCompletionClient & {
  model: string;
};

export type AgentPlanResult =
  | {
      mode: "ai";
      model: string;
      plan: ContractRiskPlan;
      reasoning: PlannerReasoning[];
    }
  | {
      mode: "deterministic-fallback";
      model: string;
      plan: ContractRiskPlan;
      reasoning: PlannerReasoning[];
      warning: string;
    };

const REQUIRED_CAPABILITIES: CapabilityId[] = [
  "contract-source",
  "permission-scan",
  "risk-explanation",
];

export async function planContractRiskReviewWithAi(
  input: PlannerInput,
  client: AiPlannerClient,
): Promise<AgentPlanResult> {
  const safePlan = planContractRiskReview(input);

  try {
    const response = (await client.completeJson({
      system: [
        "你是 Scout402 的采购规划 Agent。",
        "只分析用户目标，不执行交易，不改变预算，不添加能力。",
        "必须返回 JSON：goalSummary 和 reasoning。",
        "reasoning 必须恰好包含 contract-source、permission-scan、risk-explanation，且按此顺序。",
        "每一项包含 capabilityId 与一句中文 rationale。",
      ].join("\n"),
      user: JSON.stringify({
        goal: input.goal,
        targetContract: input.targetContract,
        maxBudgetUsdc: input.maxBudgetUsdc,
        availableCapabilities: REQUIRED_CAPABILITIES,
      }),
    })) as AiPlannerResponse;
    const reasoning = validateReasoning(response);

    return {
      mode: "ai",
      model: client.model,
      plan: {
        ...safePlan,
        goalSummary: response.goalSummary.trim(),
      },
      reasoning,
    };
  } catch {
    return {
      mode: "deterministic-fallback",
      model: client.model,
      plan: safePlan,
      reasoning: defaultReasoning(),
      warning: "模型规划不可用，已使用经过验证的确定性计划继续执行。",
    };
  }
}

function validateReasoning(response: AiPlannerResponse): PlannerReasoning[] {
  if (
    typeof response?.goalSummary !== "string" ||
    response.goalSummary.trim().length < 4 ||
    !Array.isArray(response.reasoning) ||
    response.reasoning.length !== REQUIRED_CAPABILITIES.length
  ) {
    throw new Error("模型规划结构无效");
  }

  return response.reasoning.map((item, index) => {
    if (
      item?.capabilityId !== REQUIRED_CAPABILITIES[index] ||
      typeof item.rationale !== "string" ||
      item.rationale.trim().length < 4
    ) {
      throw new Error("模型规划能力越界");
    }
    return {
      capabilityId: item.capabilityId,
      rationale: item.rationale.trim(),
    };
  });
}

function defaultReasoning(): PlannerReasoning[] {
  return [
    {
      capabilityId: "contract-source",
      rationale: "先获取经过验证、可以引用的合约源码与 ABI。",
    },
    {
      capabilityId: "permission-scan",
      rationale: "再从源码证据中提取权限与可控性信号。",
    },
    {
      capabilityId: "risk-explanation",
      rationale: "最后将信号和证据整理成人工可复核的风险报告。",
    },
  ];
}
