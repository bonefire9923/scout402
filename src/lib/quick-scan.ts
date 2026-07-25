import type { SourceFile } from "./source-lens";

export type RiskSeverity = "high" | "medium" | "low";

export type RiskEvidence = {
  file: string;
  line: number;
  snippet: string;
};

export type RiskSignal = {
  id: "role-management" | "dispute-resolution" | "emergency-pause";
  title: string;
  severity: RiskSeverity;
  classification: "privileged-control-surface";
  explanation: string;
  evidence: RiskEvidence[];
};

export type QuickScanResult = {
  serviceId: "quick-scan";
  address: string;
  engine: "deterministic-source-rules-v1";
  scannedAt: string;
  signals: RiskSignal[];
  summary: {
    high: number;
    medium: number;
    low: number;
    total: number;
  };
  disclaimer: string;
};

type QuickScanInput = {
  address: string;
  sourceFiles: SourceFile[];
  abi: unknown[];
};

type QuickScanOptions = {
  now?: () => Date;
};

type Rule = Omit<RiskSignal, "evidence"> & {
  pattern: RegExp;
};

const RULES: Rule[] = [
  {
    id: "role-management",
    title: "Role administration can change privileged actors",
    severity: "high",
    classification: "privileged-control-surface",
    explanation:
      "Access-control administration can change who is allowed to execute sensitive operations. Review role assignment, revocation, and admin separation.",
    pattern: /\b(AccessControl|grantRole|revokeRole|DEFAULT_ADMIN_ROLE)\b/,
  },
  {
    id: "dispute-resolution",
    title: "A privileged actor can resolve disputes",
    severity: "high",
    classification: "privileged-control-surface",
    explanation:
      "Dispute resolution can affect task outcomes or fund flows. Review the arbiter role, evidence requirements, and appeal path.",
    pattern: /\b(resolveDispute|ARBITER_ROLE)\b/,
  },
  {
    id: "emergency-pause",
    title: "A privileged actor can pause protocol operations",
    severity: "medium",
    classification: "privileged-control-surface",
    explanation:
      "Emergency pause controls are useful safeguards but also create an availability dependency. Review who can pause, unpause, and under what policy.",
    pattern: /\b(Pausable|PAUSER_ROLE|pause|unpause|_pause|_unpause)\b/,
  },
];

function collectEvidence(
  sourceFiles: SourceFile[],
  pattern: RegExp,
): RiskEvidence[] {
  const evidence: RiskEvidence[] = [];

  for (const source of sourceFiles) {
    const lines = source.content.split(/\r?\n/);
    for (const [index, line] of lines.entries()) {
      if (pattern.test(line)) {
        evidence.push({
          file: source.path,
          line: index + 1,
          snippet: line.trim().slice(0, 240),
        });
      }

      if (evidence.length === 3) {
        return evidence;
      }
    }
  }

  return evidence;
}

export function scanPermissionRisks(
  input: QuickScanInput,
  options: QuickScanOptions = {},
): QuickScanResult {
  if (input.sourceFiles.length === 0) {
    throw new Error("QuickScan requires verified source files");
  }

  const signals = RULES.flatMap((rule) => {
    const evidence = collectEvidence(input.sourceFiles, rule.pattern);
    if (evidence.length === 0) {
      return [];
    }

    const { pattern: _pattern, ...signal } = rule;
    return [{ ...signal, evidence }];
  });

  const summary = {
    high: signals.filter(({ severity }) => severity === "high").length,
    medium: signals.filter(({ severity }) => severity === "medium").length,
    low: signals.filter(({ severity }) => severity === "low").length,
    total: signals.length,
  };

  return {
    serviceId: "quick-scan",
    address: input.address,
    engine: "deterministic-source-rules-v1",
    scannedAt: (options.now ?? (() => new Date()))().toISOString(),
    signals,
    summary,
    disclaimer:
      "QuickScan reports explainable review signals, not confirmed exploits or a complete security audit.",
  };
}
