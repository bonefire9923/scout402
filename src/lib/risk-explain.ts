import type { QuickScanResult, RiskSignal } from "./quick-scan";

type RiskExplainInput = {
  address: string;
  verificationStatus: string;
  sourceFileCount: number;
  quickScan: QuickScanResult;
};

type RiskExplainOptions = {
  now?: () => Date;
};

const NEXT_ACTIONS: Record<RiskSignal["id"], string> = {
  "role-management":
    "Verify the admin role holder, multisig threshold, role-transfer procedure, and revocation path.",
  "dispute-resolution":
    "Verify arbiter independence, evidence requirements, payout authority, and the appeal path.",
  "emergency-pause":
    "Verify who can pause and unpause, the incident policy, monitoring, and recovery time objective.",
};

const RECOMMENDED_CHECKS: Record<RiskSignal["id"], string> = {
  "role-management":
    "Confirm privileged roles are separated and controlled by a documented multisig.",
  "dispute-resolution":
    "Trace every dispute outcome to the state and fund-flow changes it can trigger.",
  "emergency-pause":
    "Test the pause and unpause path, including who can restore normal operation.",
};

export function explainRiskReport(
  input: RiskExplainInput,
  options: RiskExplainOptions = {},
) {
  const { quickScan } = input;
  const hasHigh = quickScan.summary.high > 0;
  const hasMedium = quickScan.summary.medium > 0;
  const signalCount = quickScan.summary.total;

  const findings = quickScan.signals.map((signal) => ({
    id: signal.id,
    title: signal.title,
    severity: signal.severity,
    whyItMatters: signal.explanation,
    nextAction: NEXT_ACTIONS[signal.id],
    evidence: signal.evidence,
  }));

  return {
    serviceId: "risk-explain" as const,
    address: input.address,
    decision: hasHigh
      ? ("manual-review-required" as const)
      : hasMedium
        ? ("targeted-review-advised" as const)
        : ("no-rule-signals" as const),
    riskLevel: hasHigh
      ? ("elevated" as const)
      : hasMedium
        ? ("guarded" as const)
        : ("undetermined" as const),
    headline:
      signalCount > 0
        ? `${signalCount} privileged control signal${signalCount === 1 ? "" : "s"} need human verification`
        : "No configured control signals were found; broader review is still required",
    generatedAt: (options.now ?? (() => new Date()))().toISOString(),
    evidenceBasis: {
      verificationStatus: input.verificationStatus,
      sourceFileCount: input.sourceFileCount,
      ruleEngine: quickScan.engine,
    },
    findings,
    recommendedChecks: quickScan.signals.map(
      ({ id }) => RECOMMENDED_CHECKS[id],
    ),
    limitations: [
      "This report is not a complete smart-contract audit.",
      "The result covers configured source patterns and does not prove exploitability.",
      "Deployment configuration, off-chain governance, and runtime behavior need separate verification.",
    ],
  };
}

export type RiskExplainResult = ReturnType<typeof explainRiskReport>;
