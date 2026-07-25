import { describe, expect, it } from "vitest";

import { enhanceRiskReportWithAi } from "./ai-risk-report";
import type { RiskExplainResult } from "./risk-explain";

const REPORT = {
  serviceId: "risk-explain",
  address: "0xd98bA903eD316fb0F3CCF8D4e840f1492618B9C4",
  decision: "manual-review-required",
  riskLevel: "elevated",
  headline: "1 privileged control signal needs human verification",
  generatedAt: "2026-07-25T07:45:00Z",
  evidenceBasis: {
    verificationStatus: "exact_match",
    sourceFileCount: 1,
    ruleEngine: "deterministic-source-rules-v1",
  },
  findings: [
    {
      id: "role-management",
      title: "Privileged role management",
      severity: "high",
      whyItMatters: "A privileged role can change access.",
      nextAction: "Verify the role holder.",
      evidence: [
        {
          file: "src/TaskEscrow.sol",
          line: 8,
          snippet: "grantRole(ADMIN_ROLE, account)",
        },
      ],
    },
  ],
  recommendedChecks: ["Confirm the admin role holder."],
  limitations: ["This report is not a complete smart-contract audit."],
} satisfies RiskExplainResult;

describe("enhanceRiskReportWithAi", () => {
  it("adds a grounded model narrative without changing deterministic findings", async () => {
    const result = await enhanceRiskReportWithAi(REPORT, {
      completeJson: async () => ({
        executiveSummary: "该合约存在可改变访问权的高权限入口，需要人工核验管理员。",
        decisionRationale: "结论来自已验证源码中的角色管理证据。",
        citedFindingIds: ["role-management"],
      }),
      model: "provider/frontier-model",
    });

    expect(result.findings).toEqual(REPORT.findings);
    expect(result.agentNarrative).toEqual({
      mode: "ai",
      model: "provider/frontier-model",
      executiveSummary:
        "该合约存在可改变访问权的高权限入口，需要人工核验管理员。",
      decisionRationale: "结论来自已验证源码中的角色管理证据。",
      citedFindingIds: ["role-management"],
    });
  });

  it("falls back when the model cites evidence that does not exist", async () => {
    const result = await enhanceRiskReportWithAi(REPORT, {
      completeJson: async () => ({
        executiveSummary: "unsafe",
        decisionRationale: "invented evidence",
        citedFindingIds: ["backdoor"],
      }),
      model: "provider/frontier-model",
    });

    expect(result.agentNarrative.mode).toBe("deterministic-fallback");
    expect(result.agentNarrative.executiveSummary).toBe(REPORT.headline);
  });
});
