import type { RiskExplainResult } from "./risk-explain";
import type { JsonCompletionClient } from "./siliconflow";

type RiskNarrativeClient = JsonCompletionClient & {
  model: string;
};

type ModelNarrative = {
  executiveSummary: string;
  decisionRationale: string;
  citedFindingIds: string[];
};

type AgentNarrative =
  | ({
      mode: "ai";
      model: string;
    } & ModelNarrative)
  | ({
      mode: "deterministic-fallback";
      model: string;
      warning: string;
    } & ModelNarrative);

export async function enhanceRiskReportWithAi(
  report: RiskExplainResult,
  client: RiskNarrativeClient,
): Promise<RiskExplainResult & { agentNarrative: AgentNarrative }> {
  try {
    const response = (await client.completeJson({
      system: [
        "你是 Scout402 的证据约束型风险报告 Agent。",
        "只能使用输入 JSON 中的事实，不得声称发现漏洞，不得补充不存在的链上信息。",
        "返回 JSON：executiveSummary、decisionRationale、citedFindingIds。",
        "citedFindingIds 只能引用输入 findings 中已有的 id。",
        "请用简洁、专业、便于现场展示的中文。",
      ].join("\n"),
      user: JSON.stringify({
        address: report.address,
        decision: report.decision,
        riskLevel: report.riskLevel,
        evidenceBasis: report.evidenceBasis,
        findings: report.findings,
        limitations: report.limitations,
      }),
    })) as ModelNarrative;
    const narrative = validateNarrative(report, response);

    return {
      ...report,
      agentNarrative: {
        mode: "ai",
        model: client.model,
        ...narrative,
      },
    };
  } catch {
    return {
      ...report,
      agentNarrative: {
        mode: "deterministic-fallback",
        model: client.model,
        executiveSummary: report.headline,
        decisionRationale:
          "结论由已验证源码、确定性规则信号和保守决策策略生成。",
        citedFindingIds: report.findings.map(({ id }) => id),
        warning: "模型报告不可用，已保留可复核的确定性报告。",
      },
    };
  }
}

function validateNarrative(
  report: RiskExplainResult,
  response: ModelNarrative,
): ModelNarrative {
  if (
    typeof response?.executiveSummary !== "string" ||
    response.executiveSummary.trim().length < 4 ||
    typeof response.decisionRationale !== "string" ||
    response.decisionRationale.trim().length < 4 ||
    !Array.isArray(response.citedFindingIds)
  ) {
    throw new Error("模型报告结构无效");
  }

  const findingIds = new Set<string>(report.findings.map(({ id }) => id));
  if (
    response.citedFindingIds.some(
      (id) => typeof id !== "string" || !findingIds.has(id),
    )
  ) {
    throw new Error("模型报告引用了不存在的证据");
  }

  return {
    executiveSummary: response.executiveSummary.trim(),
    decisionRationale: response.decisionRationale.trim(),
    citedFindingIds: [...new Set(response.citedFindingIds)],
  };
}
