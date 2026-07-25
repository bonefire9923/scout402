"use client";

import { FormEvent, useMemo, useState } from "react";

const DEFAULT_TARGET = "0xd98bA903eD316fb0F3CCF8D4e840f1492618B9C4";

const capabilityPlan = [
  {
    index: "01",
    title: "获取已验证源码",
    detail: "contract-source",
    service: "SourceLens",
  },
  {
    index: "02",
    title: "提取权限信号",
    detail: "permission-scan",
    service: "QuickScan",
  },
  {
    index: "03",
    title: "生成证据报告",
    detail: "risk-explanation",
    service: "RiskExplain",
  },
];

interface MissionResult {
  requestId: string;
  buyerAddress: string;
  planning: {
    mode: "ai" | "deterministic-fallback" | "deterministic";
    model: string | null;
    reasoning: Array<{
      capabilityId: string;
      rationale: string;
    }>;
    warning?: string;
  };
  preflight: {
    network: string;
    usdcBalanceAtomic: string;
    facilitatorExactV2: boolean;
  };
  totalSpendUsdc: string;
  paymentReceipts: Array<{
    serviceId: string;
    serviceName: string;
    capability: string;
    amountUsdc: string;
    payTo: string;
    success: boolean;
    transactionHash: string;
    explorerUrl: string;
  }>;
  deliveries: {
    sourceLens: {
      verificationStatus: string;
      sourceFileCount: number;
    };
    quickScan: {
      summary: {
        high: number;
        medium: number;
        low: number;
        total: number;
      };
    };
  };
  finalReport: {
    riskLevel: string;
    decision: string;
    headline: string;
    findings: Array<{
      id: string;
      title: string;
      severity: string;
      whyItMatters: string;
    }>;
    agentNarrative?: {
      mode: "ai" | "deterministic-fallback";
      model: string;
      executiveSummary: string;
      decisionRationale: string;
    };
  };
  elapsedMs: number;
}

function compactAddress(value: string) {
  return `${value.slice(0, 8)}…${value.slice(-6)}`;
}

export default function Home() {
  const [goal, setGoal] = useState("检查这个合约的权限与可控性风险");
  const [target, setTarget] = useState(DEFAULT_TARGET);
  const [status, setStatus] = useState<
    "idle" | "planning" | "paying" | "success" | "error"
  >("idle");
  const [result, setResult] = useState<MissionResult | null>(null);
  const [error, setError] = useState("");

  const activeStep = useMemo(() => {
    if (status === "idle") return 0;
    if (status === "planning") return 2;
    if (status === "paying") return 5;
    if (status === "success") return 7;
    return 0;
  }, [status]);

  async function runMission(event: FormEvent) {
    event.preventDefault();
    setError("");
    setResult(null);
    setStatus("planning");

    await new Promise((resolve) => window.setTimeout(resolve, 420));
    setStatus("paying");

    try {
      const response = await fetch("/api/run", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          goal,
          targetContract: target,
          maxBudgetUsdc: "0.004",
        }),
      });
      const payload = await response.json();

      if (!response.ok) {
        throw new Error(payload.error ?? `HTTP ${response.status}`);
      }

      setResult(payload);
      setStatus("success");
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : "无法完成本次 Agent 采购",
      );
      setStatus("error");
    }
  }

  return (
    <main className="page-shell">
      <div className="ambient ambient-one" />
      <div className="ambient ambient-two" />

      <header className="topbar">
        <a className="brand" href="#top" aria-label="Scout402 首页">
          <span className="brand-mark">S4</span>
          <span>
            <strong>Scout402</strong>
            <small>Agent Procurement Network</small>
          </span>
        </a>
        <div className="network-lock">
          <span className="pulse" />
          <span>MONAD TESTNET</span>
          <b>10143</b>
        </div>
      </header>

      <section className="hero" id="top">
        <div className="hero-copy">
          <p className="eyebrow">AGENTIC PAYMENTS · LIVE PROTOCOL PROOF</p>
          <h1>
            机器不再只调用工具，
            <em>它开始采购。</em>
          </h1>
          <p className="hero-description">
            给 Buyer Agent 一个目标、一笔预算和一个钱包。它将任务拆成专业能力，
            经由 HTTP 402 按次购买服务，并把链上结算与交付证据带回来。
          </p>
          <div className="hero-proof">
            <div>
              <span>PAYMENT RAIL</span>
              <strong>x402 exact</strong>
            </div>
            <div>
              <span>SETTLEMENT</span>
              <strong>Testnet USDC</strong>
            </div>
            <div>
              <span>HUMAN CLICKS</span>
              <strong>1</strong>
            </div>
          </div>
        </div>

        <aside className="thesis-card">
          <span className="thesis-number">01 / THESIS</span>
          <p>
            “未来的 Agent 将成为市场上自主交易的参与者：发现服务、判断报价、完成付款，
            再验收交付。”
          </p>
          <div className="thesis-line">
            <span />
            <small>Scout402 / Wuhan Demo</small>
          </div>
        </aside>
      </section>

      <section className="console-grid">
        <form className="mission-panel panel" onSubmit={runMission}>
          <div className="panel-heading">
            <div>
              <span className="section-index">01</span>
              <p className="section-label">MISSION BRIEF</p>
              <h2>只描述目标，不指定服务</h2>
            </div>
            <span className="mode-chip">
              {result?.planning.model
                ? `AI PLANNER · ${result.planning.model.split("/").at(-1)}`
                : "AI PLANNER + SAFETY GUARD"}
            </span>
          </div>

          <label>
            <span>调查目标</span>
            <textarea
              value={goal}
              onChange={(event) => setGoal(event.target.value)}
              rows={2}
              disabled={status === "planning" || status === "paying"}
            />
          </label>

          <label>
            <span>Monad Testnet 合约</span>
            <input
              value={target}
              onChange={(event) => setTarget(event.target.value)}
              disabled={status === "planning" || status === "paying"}
            />
          </label>

          <div className="budget-row">
            <label>
              <span>最高预算</span>
              <div className="budget-value">
                <strong>0.004</strong>
                <small>USDC</small>
              </div>
            </label>
            <div className="budget-guard">
              <span>预算守卫</span>
              <strong>付款前校验</strong>
            </div>
          </div>

          <button
            className="launch-button"
            disabled={status === "planning" || status === "paying"}
          >
            <span>
              {status === "planning"
                ? "正在拆解任务"
                : status === "paying"
                  ? "Agent 正在采购"
                  : "启动 Agent 尽调"}
            </span>
            <b>{status === "planning" || status === "paying" ? "···" : "↗"}</b>
          </button>

          <p className="safety-note">
            无 MetaMask 弹窗 · 服务端低余额钱包 · 非 10143 网络签名前停止
          </p>
        </form>

        <section className="plan-panel panel">
          <div className="panel-heading">
            <div>
              <span className="section-index">02</span>
              <p className="section-label">CAPABILITY PLAN</p>
              <h2>一个目标，三项专业能力</h2>
            </div>
            <span className="live-tag">
              <i />{" "}
              {result?.planning.mode === "ai"
                ? "MODEL REASONING"
                : "SAFE FALLBACK READY"}
            </span>
          </div>

          <div className="capability-list">
            {capabilityPlan.map((capability, index) => (
              <article
                className={`capability ${
                  activeStep >= index + 1 ? "is-active" : ""
                }`}
                key={capability.detail}
              >
                <span className="capability-index">{capability.index}</span>
                <div>
                  <h3>{capability.title}</h3>
                  <p>{capability.detail}</p>
                </div>
                <span className="provider">
                  {activeStep >= index + 1 ? capability.service : "待发现"}
                </span>
              </article>
            ))}
          </div>

          <div className="routing-note">
            <span>ROUTING LOGIC</span>
            <p>
              拆解为多个子任务后，Agent 为每项能力寻找更专注的服务，
              从而以更高质量完成整体目标。
            </p>
          </div>
        </section>
      </section>

      <section className="execution-panel panel">
        <div className="panel-heading execution-heading">
          <div>
            <span className="section-index">03</span>
            <p className="section-label">PROTOCOL TRACE</p>
            <h2>三笔采购，完整展示 Agent 如何自主成交</h2>
          </div>
          <span className={`execution-state state-${status}`}>
            {status === "success"
              ? "SETTLED"
              : status === "error"
                ? "STOPPED"
                : status === "idle"
                  ? "READY"
                  : "RUNNING"}
          </span>
        </div>

        <div className="trace">
          {[
            ["理解并拆解目标", "SiliconFlow Planner"],
            ["采购 SourceLens", "verified source · $0.001"],
            ["结算第 1 笔 402", "Monad Testnet"],
            ["采购 QuickScan", "permission signals · $0.001"],
            ["结算第 2 笔 402", "Monad Testnet"],
            ["采购 RiskExplain", "grounded report · $0.001"],
            ["汇总交付与 3 张凭证", "Evidence + Transactions"],
          ].map(([title, detail], index) => (
            <div
              className={`trace-step ${
                activeStep > index ? "is-done" : ""
              } ${activeStep === index && status !== "idle" ? "is-current" : ""}`}
              key={title}
            >
              <span className="trace-dot">
                {activeStep > index ? "✓" : String(index + 1).padStart(2, "0")}
              </span>
              <div>
                <strong>{title}</strong>
                <small>{detail}</small>
              </div>
            </div>
          ))}
        </div>

        {error ? (
          <div className="error-banner">
            <strong>付款前安全停止</strong>
            <span>{error}</span>
          </div>
        ) : null}
      </section>

      {result ? (
        <section className="evidence-grid">
          <article className="receipt panel">
            <div className="receipt-top">
              <div>
                <span className="section-index">04</span>
                <p className="section-label">PROCUREMENT RECEIPT</p>
                <h2>三笔链上采购凭证</h2>
              </div>
              <span className="settled-stamp">
                {result.totalSpendUsdc} USDC · SETTLED
              </span>
            </div>

            <dl>
              <div>
                <dt>Request ID</dt>
                <dd>{result.requestId}</dd>
              </div>
              <div>
                <dt>Buyer Agent</dt>
                <dd title={result.buyerAddress}>
                  {compactAddress(result.buyerAddress)}
                </dd>
              </div>
              <div>
                <dt>AI Planner</dt>
                <dd>
                  {result.planning.model?.split("/").at(-1) ??
                    "deterministic fallback"}
                </dd>
              </div>
              <div>
                <dt>Network</dt>
                <dd>{result.preflight.network}</dd>
              </div>
              <div>
                <dt>Evidence</dt>
                <dd>
                  {result.deliveries.sourceLens.sourceFileCount} verified source
                  file(s)
                </dd>
              </div>
              <div>
                <dt>Elapsed</dt>
                <dd>{(result.elapsedMs / 1000).toFixed(2)}s</dd>
              </div>
            </dl>

            <div className="receipt-list">
              {result.paymentReceipts.map((receipt, index) => (
                <a
                  className="tx-link"
                  href={receipt.explorerUrl}
                  target="_blank"
                  rel="noreferrer"
                  key={receipt.transactionHash}
                >
                  <span>
                    0{index + 1} · {receipt.serviceName}
                    <small>{receipt.capability}</small>
                  </span>
                  <b>
                    {receipt.amountUsdc} USDC ·{" "}
                    {compactAddress(receipt.transactionHash)} ↗
                  </b>
                </a>
              ))}
            </div>
          </article>

          <article className="delivery-card panel">
            <p className="section-label">DECISION-READY DELIVERY</p>
            <h2>
              {result.finalReport.riskLevel.toUpperCase()} ·{" "}
              {result.finalReport.decision}
            </h2>
            <p className="report-summary">
              {result.finalReport.agentNarrative?.executiveSummary ??
                result.finalReport.headline}
            </p>
            <div className="finding-row">
              <span>
                HIGH <b>{result.deliveries.quickScan.summary.high}</b>
              </span>
              <span>
                MEDIUM <b>{result.deliveries.quickScan.summary.medium}</b>
              </span>
              <span>
                SIGNALS <b>{result.deliveries.quickScan.summary.total}</b>
              </span>
            </div>
            {result.finalReport.findings.slice(0, 3).map((finding) => (
              <div className="finding" key={finding.id}>
                <span>{finding.severity}</span>
                <div>
                  <strong>{finding.title}</strong>
                  <p>{finding.whyItMatters}</p>
                </div>
              </div>
            ))}
            <div className="delivery-proof">
              <span>SOURCIFY FACTS</span>
              <span>RULE EVIDENCE</span>
              <span>
                {result.finalReport.agentNarrative?.mode === "ai"
                  ? "AI NARRATIVE"
                  : "SAFE FALLBACK"}
              </span>
            </div>
          </article>
        </section>
      ) : null}

      <footer>
        <span>SCOUT402 / BUILT ON MONAD TESTNET</span>
        <p>AI 规划 · 三服务自主采购 · 三笔 x402 结算 · 可验证交付</p>
      </footer>
    </main>
  );
}
