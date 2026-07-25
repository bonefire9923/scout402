import { describe, expect, it, vi } from "vitest";

import type { ServiceConfig } from "./env";
import { runScout402Mission } from "./mission";
import type { QuickScanResult } from "./quick-scan";
import type { RiskExplainResult } from "./risk-explain";
import type { SourceLensResult } from "./source-lens";

const TARGET = "0xd98bA903eD316fb0F3CCF8D4e840f1492618B9C4";
const PRIVATE_KEY = `0x${"11".repeat(32)}` as const;

const services: ServiceConfig[] = [
  {
    id: "source-lens",
    name: "SourceLens",
    capability: "contract-source",
    payTo: "0x1111111111111111111111111111111111111111",
    priceUsdc: "0.001",
    atomicAmount: "1000",
  },
  {
    id: "quick-scan",
    name: "QuickScan",
    capability: "permission-scan",
    payTo: "0x2222222222222222222222222222222222222222",
    priceUsdc: "0.001",
    atomicAmount: "1000",
  },
  {
    id: "risk-explain",
    name: "RiskExplain",
    capability: "risk-explanation",
    payTo: "0x3333333333333333333333333333333333333333",
    priceUsdc: "0.001",
    atomicAmount: "1000",
  },
];

const sourceLens: SourceLensResult = {
  serviceId: "source-lens",
  address: TARGET,
  network: "eip155:10143",
  verificationStatus: "exact_match",
  creationMatch: "exact_match",
  runtimeMatch: "exact_match",
  verifiedAt: "2026-07-21T11:38:58Z",
  inspectedAt: "2026-07-25T07:30:00Z",
  sourceFileCount: 1,
  sourceFiles: [
    {
      path: "src/TaskEscrow.sol",
      content:
        "contract TaskEscrow { function pause() external onlyRole(PAUSER_ROLE) {} }",
    },
  ],
  abi: [{ type: "function", name: "pause" }],
  bytecode: { exists: true, sizeBytes: 5 },
};

const quickScan: QuickScanResult = {
  serviceId: "quick-scan",
  address: TARGET,
  engine: "deterministic-source-rules-v1",
  scannedAt: "2026-07-25T07:40:00Z",
  signals: [],
  summary: { high: 0, medium: 0, low: 0, total: 0 },
  disclaimer: "QuickScan reports explainable review signals.",
};

const report: RiskExplainResult = {
  serviceId: "risk-explain",
  address: TARGET,
  decision: "no-rule-signals",
  riskLevel: "undetermined",
  headline: "No configured control signals were found",
  generatedAt: "2026-07-25T07:45:00Z",
  evidenceBasis: {
    verificationStatus: "exact_match",
    sourceFileCount: 1,
    ruleEngine: "deterministic-source-rules-v1",
  },
  findings: [],
  recommendedChecks: [],
  limitations: ["This report is not a complete smart-contract audit."],
};

describe("runScout402Mission", () => {
  it("executes SourceLens, QuickScan, then RiskExplain with three receipts", async () => {
    const calls: string[] = [];
    const internalFetch = vi.fn<typeof fetch>();
    const execute = async (options: {
      endpoint: string | URL;
      fetch?: typeof fetch;
      init?: RequestInit;
      requestId: string;
      service: ServiceConfig;
    }) => {
      calls.push(options.service.id);
      expect(options.fetch).toBe(internalFetch);

      if (options.service.id === "source-lens") {
        expect(String(options.endpoint)).toContain(
          `/api/services/source-lens?target=${TARGET}`,
        );
        return paidResult(options.service, "01", {
          delivery: sourceLens,
        });
      }

      if (options.service.id === "quick-scan") {
        expect(JSON.parse(String(options.init?.body))).toEqual(sourceLens);
        return paidResult(options.service, "02", {
          delivery: quickScan,
        });
      }

      expect(JSON.parse(String(options.init?.body))).toEqual({
        address: TARGET,
        verificationStatus: "exact_match",
        sourceFileCount: 1,
        quickScan,
      });
      return paidResult(options.service, "03", {
        delivery: report,
      });
    };

    const result = await runScout402Mission({
      execute,
      fetch: internalFetch,
      goal: "检查这个合约的权限与风险",
      maxBudgetUsdc: "0.01",
      origin: "http://localhost:3000",
      privateKey: PRIVATE_KEY,
      requestId: "mission-1",
      services,
      targetContract: TARGET,
    });

    expect(calls).toEqual(["source-lens", "quick-scan", "risk-explain"]);
    expect(result.plan.capabilities).toHaveLength(3);
    expect(result.totalSpendUsdc).toBe("0.003");
    expect(result.paymentReceipts).toEqual([
      expect.objectContaining({
        serviceId: "source-lens",
        transactionHash: `0x${"01".repeat(32)}`,
      }),
      expect.objectContaining({
        serviceId: "quick-scan",
        transactionHash: `0x${"02".repeat(32)}`,
      }),
      expect.objectContaining({
        serviceId: "risk-explain",
        transactionHash: `0x${"03".repeat(32)}`,
      }),
    ]);
    expect(result.finalReport).toEqual(report);
    expect(result.timeline.map(({ event }) => event)).toEqual([
      "plan_created",
      "source_lens_settled",
      "quick_scan_settled",
      "risk_explain_settled",
      "mission_completed",
    ]);
  });
});

function paidResult(
  service: ServiceConfig,
  txByte: string,
  delivery: unknown,
) {
  return {
    service: {
      id: service.id,
      name: service.name,
      capability: service.capability,
      priceUsdc: service.priceUsdc,
    },
    quote: {
      scheme: "exact",
      network: "eip155:10143",
      asset: "0x534b2f3A21130d7a60830c2Df862319e593943A3",
      amount: "1000",
      payTo: service.payTo,
    },
    settlement: {
      success: true,
      transactionHash: `0x${txByte.repeat(32)}`,
      network: "eip155:10143",
    },
    delivery,
    elapsedMs: 1,
  };
}
