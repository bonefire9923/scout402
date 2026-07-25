import { describe, expect, it } from "vitest";

import type { QuickScanResult } from "./quick-scan";
import { explainRiskReport } from "./risk-explain";

const TARGET = "0xd98bA903eD316fb0F3CCF8D4e840f1492618B9C4";

const quickScan: QuickScanResult = {
  serviceId: "quick-scan",
  address: TARGET,
  engine: "deterministic-source-rules-v1",
  scannedAt: "2026-07-25T07:40:00.000Z",
  signals: [
    {
      id: "role-management",
      title: "Role administration can change privileged actors",
      severity: "high",
      classification: "privileged-control-surface",
      explanation: "Review admin separation.",
      evidence: [
        {
          file: "src/TaskEscrow.sol",
          line: 9,
          snippet: "grantRole(DEFAULT_ADMIN_ROLE, next);",
        },
      ],
    },
    {
      id: "emergency-pause",
      title: "A privileged actor can pause protocol operations",
      severity: "medium",
      classification: "privileged-control-surface",
      explanation: "Review pause policy.",
      evidence: [
        {
          file: "src/TaskEscrow.sol",
          line: 2,
          snippet: "function pause() external onlyRole(PAUSER_ROLE)",
        },
      ],
    },
  ],
  summary: {
    high: 1,
    medium: 1,
    low: 0,
    total: 2,
  },
  disclaimer: "QuickScan reports explainable review signals.",
};

describe("explainRiskReport", () => {
  it("turns scan evidence into a concise decision report", () => {
    const report = explainRiskReport(
      {
        address: TARGET,
        verificationStatus: "exact_match",
        sourceFileCount: 32,
        quickScan,
      },
      { now: () => new Date("2026-07-25T07:45:00Z") },
    );

    expect(report).toEqual(
      expect.objectContaining({
        serviceId: "risk-explain",
        address: TARGET,
        decision: "manual-review-required",
        riskLevel: "elevated",
        generatedAt: "2026-07-25T07:45:00.000Z",
        headline: "2 privileged control signals need human verification",
        evidenceBasis: {
          verificationStatus: "exact_match",
          sourceFileCount: 32,
          ruleEngine: "deterministic-source-rules-v1",
        },
      }),
    );
    expect(report.findings).toEqual([
      expect.objectContaining({
        id: "role-management",
        severity: "high",
        nextAction: expect.stringContaining("admin"),
        evidence: [
          expect.objectContaining({
            file: "src/TaskEscrow.sol",
            line: 9,
          }),
        ],
      }),
      expect.objectContaining({
        id: "emergency-pause",
        severity: "medium",
        nextAction: expect.stringContaining("pause"),
      }),
    ]);
    expect(report.recommendedChecks).toEqual(
      expect.arrayContaining([
        expect.stringContaining("multisig"),
        expect.stringContaining("pause"),
      ]),
    );
  });

  it("keeps a clean rule scan appropriately cautious", () => {
    const report = explainRiskReport({
      address: TARGET,
      verificationStatus: "exact_match",
      sourceFileCount: 1,
      quickScan: {
        ...quickScan,
        signals: [],
        summary: { high: 0, medium: 0, low: 0, total: 0 },
      },
    });

    expect(report.decision).toBe("no-rule-signals");
    expect(report.riskLevel).toBe("undetermined");
    expect(report.headline).toContain("No configured control signals");
    expect(report.limitations).toContain(
      "This report is not a complete smart-contract audit.",
    );
  });
});
