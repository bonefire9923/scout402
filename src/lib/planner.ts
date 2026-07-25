type CapabilityId =
  | "contract-source"
  | "permission-scan"
  | "risk-explanation";

export interface CapabilityPlanItem {
  id: CapabilityId;
  title: string;
  dependsOn: CapabilityId[];
}

export interface ContractRiskPlan {
  taskType: "contract-risk-review";
  goalSummary: string;
  targetContract: string;
  maxBudgetUsdc: string;
  capabilities: CapabilityPlanItem[];
}

interface ContractRiskPlanInput {
  goal: string;
  targetContract: string;
  maxBudgetUsdc: string;
}

const SUPPORTED_GOAL = /(权限|风险|尽调|审查|检查|可控性)/;
const OUT_OF_SCOPE_GOAL = /(修复|部署|攻击|转账|交易执行)/;
const EVM_ADDRESS = /^0x[a-fA-F0-9]{40}$/;
const P0_MINIMUM_BUDGET_USDC = 0.003;

export function planContractRiskReview(
  input: ContractRiskPlanInput,
): ContractRiskPlan {
  const goal = input.goal.trim();

  if (!SUPPORTED_GOAL.test(goal) || OUT_OF_SCOPE_GOAL.test(goal)) {
    throw new Error("当前只支持合约权限与风险调查");
  }

  if (!EVM_ADDRESS.test(input.targetContract)) {
    throw new Error("请输入有效的 EVM 合约地址");
  }

  const maxBudget = Number(input.maxBudgetUsdc);
  if (
    !Number.isFinite(maxBudget) ||
    maxBudget < P0_MINIMUM_BUDGET_USDC
  ) {
    throw new Error("预算至少需要 0.003 USDC");
  }

  return {
    taskType: "contract-risk-review",
    goalSummary: goal,
    targetContract: input.targetContract,
    maxBudgetUsdc: input.maxBudgetUsdc,
    capabilities: [
      {
        id: "contract-source",
        title: "获取已验证源码与 ABI",
        dependsOn: [],
      },
      {
        id: "permission-scan",
        title: "提取权限与可控性信号",
        dependsOn: ["contract-source"],
      },
      {
        id: "risk-explanation",
        title: "生成带证据的风险说明",
        dependsOn: ["contract-source", "permission-scan"],
      },
    ],
  };
}
