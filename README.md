# Scout402

Scout402 是一个运行在 Monad Testnet 的 Agent 服务采购 Demo：用户只给出调查目标、合约地址和预算，Buyer Agent 先拆解所需能力，再使用 x402 按次购买源码提取、权限风险扫描和报告解释服务，并把三次真实测试网支付组合成一份带证据的风险信号报告。

它的竞赛主线不是“再做一个 AI 审计工具”，而是证明一件更大的事：未来的 Agent 可以拿着任务、预算和钱包，自主发现服务、付款并验收结果。

> Agent 不再只是一个工具，而开始成为市场上自主交易的参与者。

当前实现包含：

- `deepseek-ai/DeepSeek-V4-Pro` Buyer Planner：理解目标并解释三步任务拆解；
- SourceLens：从 Monad Testnet 与 Sourcify 获取可引用的已验证源码；
- QuickScan：用确定性规则提取权限、暂停、争议处理等证据信号；
- RiskExplain：用模型生成受证据约束的中文决策报告；
- 三个独立 x402 付费接口，每项 `0.001 Testnet USDC`；
- Monad Testnet 网络、余额、报价、收款地址和证据引用安全守卫；
- 一键执行 UI、三张链上交易凭证与 Monad Explorer 链接。

模型不可用或输出越界时，规划与报告会降级到确定性版本，三笔支付与证据链仍可完成。

## 本地运行

```bash
pnpm install
scripts/configure-siliconflow.sh
scripts/configure-buyer.sh
pnpm test
pnpm dev
```

所有密钥只保存在被 Git 忽略的 `.env.local` 中。部署时应把同名变量设置成服务端环境变量，不得使用 `NEXT_PUBLIC_` 前缀。

## 比赛文档

1. [产品锁定](docs/hackathon/00-product-lock.md)
2. [技术设计](docs/hackathon/01-technical-design.md)
3. [比赛日 Runbook](docs/hackathon/02-race-day-runbook.md)
4. [Demo 演讲稿](docs/hackathon/03-demo-script.md)
5. [证据记录](docs/hackathon/04-evidence-log.md)
6. [比赛开发工具箱](docs/hackathon/05-build-toolbox.md)
7. [部署与录屏 Runbook](docs/hackathon/06-deploy-and-record.md)

比赛当天以比赛日 Runbook 和录屏 Runbook 为主文件；产品锁定和技术设计用于约束范围；Demo 演讲稿用于最终展示；证据记录用于保存公开地址、交易哈希和验证结果。
