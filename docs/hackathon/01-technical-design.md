# Scout402 技术设计

**状态：** 待用户最终审核  
**日期：** 2026-07-23  
**约束：** 本文描述架构、接口和验收要求，不包含可直接复制的实现代码。

## 架构目标

系统必须用最少组件证明以下闭环：

1. Buyer Agent 发现满足任务能力的服务。
2. Buyer Agent 请求服务并收到标准 HTTP 402。
3. Buyer Agent 在预算约束内签署支付授权。
4. x402 Facilitator 在 Monad Testnet 完成结算。
5. 服务交付结构化结果。
6. Buyer Agent 将多个结果组合成最终报告。

## 总体架构

```mermaid
flowchart LR
    U["用户输入合约地址和预算"] --> UI["单页采购控制台"]
    UI --> BO["Buyer Orchestrator"]
    BO --> C["服务目录"]
    BO --> SL["SourceLens"]
    BO --> QS["QuickScan"]
    BO --> RE["RiskExplain"]
    BO -. "P1 候选" .-> DS["DeepScan"]
    SL --> RPC["Monad Testnet RPC"]
    SL --> SF["Sourcify API"]
    QS --> SR["源码与 ABI 规则扫描"]
    DS --> SR
    RE --> TM["模板报告 / 可选 LLM"]
    BO <--> XF["x402 Facilitator"]
    XF <--> M["Monad Testnet"]
    M --> EX["Monad Testnet Explorer"]
```

## 组件边界

### MVP 部署拓扑

为控制单人开发量，P0 可以把 UI、Buyer Orchestrator 和三个服务入口部署在同一个 Next.js 应用中，但每个服务必须保持独立的接口、价格、结果结构和 `payTo` 地址。

演示时应称它们为“协议兼容的独立服务模块”，不能声称已经由三家真实公司分别运营。该拓扑只减少部署工作，不改变 Buyer 必须分别经历三次 402 和三次真实结算的要求。

### 单页采购控制台

职责：

- 接收一个预先验证过的 Monad Testnet 合约地址。
- 展示 Buyer 钱包地址、可用预算和网络状态。
- 展示发现的候选服务、能力、价格和是否被选择。
- 以时间线显示每个服务的支付与执行状态。
- 展示最终风险信号、总成本、耗时和交易链接。

不负责：

- 保存私钥。
- 判断服务选择。
- 直接调用第三方 LLM。
- 伪造交易成功状态。

### Buyer Orchestrator

职责：

- 加载服务目录。
- 校验任务需要的能力集合。
- P0 按固定顺序组合 SourceLens、QuickScan、RiskExplain。
- P1 按能力、预算和健康状态选择 QuickScan 或 DeepScan。
- 为每个选中服务发起请求。
- 处理 402、签名、重试、结算和结果传递。
- 将每一步状态发送给 UI。

约束：

- 使用比赛专用低余额钱包。
- 单次任务最高预算由配置限制。
- 不使用自由规划 LLM 控制付款。
- 同一服务失败最多重试一次。

### 服务目录

服务目录是只读配置，不是链上注册表。每个条目包含：

| 字段 | 含义 |
|---|---|
| `id` | 稳定服务标识 |
| `name` | UI 展示名称 |
| `capability` | `contract-source`、`permission-scan` 或 `risk-explanation` |
| `endpoint` | 服务 URL |
| `expectedPrice` | 用于路由估算的价格 |
| `payTo` | 预期收款地址，用于 UI 对照 |
| `health` | 当前是否允许被选择 |
| `mode` | `quick`、`deep` 或 `default` |

实际付款要求以服务端返回的 402 为准。如果 402 中的价格或 `payTo` 与目录不一致，Buyer 必须停止该服务并在 UI 标记配置不匹配。

### SourceLens

输入：

- Monad Testnet 合约地址。

外部数据：

- Monad Testnet RPC 的链 ID、字节码和必要只读调用。
- Sourcify 合约查询 API 的验证状态、源码和 ABI。

输出：

- 地址与网络。
- 是否存在字节码。
- Sourcify 匹配类型。
- 源码文件列表及内容。
- ABI。
- 数据获取时间。
- 数据来源标识。

失败行为：

- 地址格式错误：付款前拒绝。
- 地址无字节码：返回明确业务错误，不继续下游付款。
- 合约未验证：返回 `unverified`，不宣称能够做源码级检查。
- Sourcify 暂时不可用：仅允许对当天已经成功查询过的同一地址使用带时间戳的缓存结果，并在 UI 明确标记 `cached`；不得伪装成实时查询。

### QuickScan

输入：

- SourceLens 的源码、ABI 与地址信息。

确定性信号：

- 所有者或角色控制。
- 增发能力。
- 暂停能力。
- 黑名单或限制转账能力。
- 代理升级入口。
- `delegatecall` 等高权限执行信号。

输出中的每条信号必须包含：

- 信号类型。
- 严重级别。
- 简短结论。
- 命中的函数、修饰器、ABI 项或源码片段位置。
- 规则标识。

QuickScan 不声称发现所有漏洞，不输出“绝对安全”。

### DeepScan

DeepScan 仅属于 P1。它与 QuickScan 具有相同输入输出结构，但价格更高、规则集合更多。若没有足够时间实现可观察的额外结果，应删除 DeepScan，而不是复制 QuickScan 后伪装成深度服务。

### RiskExplain

输入：

- SourceLens 原始事实。
- QuickScan 或 DeepScan 风险信号。

输出：

- 风险概览。
- 按严重级别排列的信号。
- 每条信号的证据说明。
- “不是完整安全审计”的范围声明。

AI 使用原则：

- LLM 只能改写和组织已有事实。
- LLM 不得新增没有证据的风险。
- 报告必须有确定性模板作为兜底。
- LLM 超时预算不超过 8 秒，超时后立即使用模板。

## x402 支付设计

### 网络与协议

| 参数 | 值 |
|---|---|
| Network | Monad Testnet |
| CAIP-2 Network | `eip155:10143` |
| Scheme | `exact` |
| Facilitator | `https://x402-facilitator.molandak.org` |
| Testnet RPC | `https://testnet-rpc.monad.xyz` |
| Testnet Explorer | `https://testnet.monadscan.com` |
| Testnet USDC | `0x534b2f3A21130d7a60830c2Df862319e593943A3` |

### 单个服务状态机

```mermaid
stateDiagram-v2
    [*] --> discovered
    discovered --> requesting
    requesting --> payment_required: HTTP 402
    payment_required --> signing
    signing --> settling
    settling --> executing: settlement success
    executing --> completed: result received
    requesting --> failed: non-402 error
    signing --> failed: signature error
    settling --> failed: verify or settle error
    executing --> failed: service error or timeout
    failed --> requesting: one retry allowed
    completed --> [*]
```

UI 只有在收到真实支付结果和服务结果后才能显示完成。动画延迟可以帮助评委观察，但不得把模拟延迟当作链上确认。

## P1 预算路由

任务需要三个能力：

- `contract-source`
- `permission-scan`
- `risk-explanation`

选择规则按以下顺序执行：

1. 排除健康检查失败的服务。
2. 确保每种必需能力至少选择一个服务。
3. 计算组合总价。
4. 排除超过预算的组合。
5. P1 默认选择满足预算的最低价组合。
6. UI 展示被排除服务及唯一、可复述的原因。

不引入不可解释的综合评分。

## 错误处理与降级

| 故障 | 行为 |
|---|---|
| Facilitator `/supported` 不可用 | 阻止开始任务，显示预检失败 |
| Buyer USDC 不足 | 阻止签名，显示余额不足 |
| 402 内容与目录不一致 | 停止该服务，显示价格或收款地址异常 |
| SourceLens 未找到已验证源码 | 返回范围受限结果，不继续源码扫描 |
| QuickScan 失败 | 重试一次；仍失败则停止，不生成虚假报告 |
| LLM 超时或失败 | 使用确定性模板报告 |
| 单笔结算长时间 pending | UI 保持 pending，并提供交易链接 |
| P1 路由实现不稳定 | 切回 P0 固定三服务 |

## 安全边界

- 私钥只通过本地环境变量或受限密钥文件加载。
- 文档、日志、截图和 Git 历史不得包含私钥。
- Buyer 钱包只保留 Demo 所需的少量测试资产。
- 服务端不得记录完整签名材料以外的不必要敏感信息。
- UI 隐藏私钥，只展示公开地址和余额。
- 所有价格与收款地址在付款前校验。

建议环境变量名称：

- `BUYER_PRIVATE_KEY`
- `BUYER_MAX_BUDGET_USDC`
- `SOURCE_LENS_PAY_TO`
- `QUICK_SCAN_PAY_TO`
- `DEEP_SCAN_PAY_TO`
- `RISK_EXPLAIN_PAY_TO`
- `MONAD_TESTNET_RPC_URL`
- `X402_FACILITATOR_URL`
- `LLM_API_KEY`

`LLM_API_KEY` 是可选项；缺失时必须使用模板报告。

## 验证策略

按风险从高到低验证：

1. 单个付费接口完整经历 402、签名、结算和返回。
2. 三个不同 `payTo` 地址分别收到支付。
3. SourceLens 对已验证目标返回真实源码与 ABI。
4. QuickScan 对预先选定的目标稳定返回可见信号与证据。
5. RiskExplain 在有 LLM和无 LLM 两种情况下都能生成报告。
6. Buyer Orchestrator 能连续完成整条链路。
7. UI 中的状态、金额、地址和交易哈希与实际结果一致。
8. P1 路由能解释为什么排除 DeepScan。

## 当前可行性结论

截至 2026-07-23 已验证：

- 本机 Node.js、npm 和 Foundry 可用。
- Monad 主网与测试网 RPC 可访问。
- x402 Facilitator 在线并声明支持 `eip155:10143` 的 `exact`。
- Sourcify 支持 Monad Testnet，且能够返回 exact-match 合约源码和 ABI。

尚未验证：

- 使用比赛专用钱包完成一次真实 x402 Testnet USDC 结算。

因此产品方向为 **Go**，支付闭环为比赛实现的第一道强制门槛。

## 官方参考

- Monad x402 指南：<https://docs.monad.xyz/guides/x402>
- Monad Testnet 信息：<https://docs.monad.xyz/developer-essentials/testnets>
- Sourcify Contract Lookup API：<https://docs.sourcify.dev/docs/api/>
