import { describe, expect, it } from "vitest";

import { planContractRiskReview } from "./planner";

const TARGET_CONTRACT = "0xd98bA903eD316fb0F3CCF8D4e840f1492618B9C4";

describe("planContractRiskReview", () => {
  it("turns a supported goal into a provider-neutral capability plan", () => {
    const plan = planContractRiskReview({
      goal: "检查这个合约的权限与可控性风险",
      targetContract: TARGET_CONTRACT,
      maxBudgetUsdc: "0.004",
    });

    expect(plan).toEqual({
      taskType: "contract-risk-review",
      goalSummary: "检查这个合约的权限与可控性风险",
      targetContract: TARGET_CONTRACT,
      maxBudgetUsdc: "0.004",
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
    });

    expect(JSON.stringify(plan)).not.toMatch(
      /SourceLens|QuickScan|DeepScan|RiskExplain/,
    );
  });

  it.each([
    {
      input: {
        goal: "帮我自动修复这个合约",
        targetContract: TARGET_CONTRACT,
        maxBudgetUsdc: "0.004",
      },
      message: "当前只支持合约权限与风险调查",
    },
    {
      input: {
        goal: "检查合约权限风险",
        targetContract: "0x1234",
        maxBudgetUsdc: "0.004",
      },
      message: "请输入有效的 EVM 合约地址",
    },
    {
      input: {
        goal: "检查合约权限风险",
        targetContract: TARGET_CONTRACT,
        maxBudgetUsdc: "0.002",
      },
      message: "预算至少需要 0.003 USDC",
    },
  ])("rejects invalid work before service discovery: $message", ({ input, message }) => {
    expect(() => planContractRiskReview(input)).toThrow(message);
  });
});
