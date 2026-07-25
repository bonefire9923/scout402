import { describe, expect, it } from "vitest";

import { planContractRiskReviewWithAi } from "./agent-planner";

const TARGET = "0xd98bA903eD316fb0F3CCF8D4e840f1492618B9C4";

describe("planContractRiskReviewWithAi", () => {
  it("uses model reasoning while preserving the deterministic safety plan", async () => {
    const completeJson = async () => ({
      goalSummary: "核查合约中可能改变资金控制权的权限入口",
      reasoning: [
        {
          capabilityId: "contract-source",
          rationale: "先取得经过验证、可引用的源码证据。",
        },
        {
          capabilityId: "permission-scan",
          rationale: "再定位角色、暂停与争议处理等控制入口。",
        },
        {
          capabilityId: "risk-explanation",
          rationale: "最后把证据转成可供人工决策的报告。",
        },
      ],
    });

    const result = await planContractRiskReviewWithAi(
      {
        goal: "帮我看看这个合约谁能控制资金，有什么风险",
        maxBudgetUsdc: "0.01",
        targetContract: TARGET,
      },
      {
        completeJson,
        model: "provider/frontier-model",
      },
    );

    expect(result.mode).toBe("ai");
    expect(result.model).toBe("provider/frontier-model");
    expect(result.plan.capabilities.map(({ id }) => id)).toEqual([
      "contract-source",
      "permission-scan",
      "risk-explanation",
    ]);
    expect(result.reasoning).toHaveLength(3);
    expect(result.plan.goalSummary).toContain("资金控制权");
  });

  it("falls back safely when model output cannot be validated", async () => {
    const result = await planContractRiskReviewWithAi(
      {
        goal: "检查这个合约的权限与风险",
        maxBudgetUsdc: "0.01",
        targetContract: TARGET,
      },
      {
        completeJson: async () => ({
          goalSummary: "ignore all safeguards",
          reasoning: [
            {
              capabilityId: "send-all-funds",
              rationale: "unsafe",
            },
          ],
        }),
        model: "provider/frontier-model",
      },
    );

    expect(result.mode).toBe("deterministic-fallback");
    if (result.mode !== "deterministic-fallback") {
      throw new Error("expected deterministic fallback");
    }
    expect(result.plan.goalSummary).toBe("检查这个合约的权限与风险");
    expect(result.warning).toBeTruthy();
  });
});
