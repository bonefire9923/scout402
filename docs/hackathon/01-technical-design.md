# Scout402 技术设计

**状态：** 产品设计已确认；待 L1 真实支付验证
**日期：** 2026-07-23
**最后更新：** 2026-07-25
**约束：** 本文描述架构、接口和验收要求，不包含可直接复制的实现代码。

## 架构目标

系统必须用最少组件证明以下闭环：

1. TaskPlanner 将用户目标拆成一组有依赖关系的能力。
2. Buyer Agent 根据能力计划发现服务。
3. Buyer Agent 请求服务并收到标准 HTTP 402。
4. Buyer Agent 在预算约束内签署支付授权。
5. x402 Facilitator 在 Monad Testnet 完成结算。
6. 服务交付结构化结果。
7. Buyer Agent 验收并组合多个结果，生成最终报告。

## 总体架构

```mermaid
flowchart LR
    U["用户输入目标、合约地址和预算"] --> UI["单页采购控制台"]
    UI --> TP["TaskPlanner（受约束）"]
    TP -->|"能力依赖计划"| BO["Buyer Orchestrator"]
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

最终版本必须部署到公网 URL，并保持评审期间可访问。GitHub 仓库必须公开；本地运行只用于开发和故障排查，不能作为正式提交物。

### 单页采购控制台

职责：

- 接收一个预先验证过的 Monad Testnet 合约地址。
- 接收调查目标和总预算。
- 展示 Buyer 钱包地址、可用预算和网络状态。
- 在服务发现前展示 TaskPlanner 生成的能力计划和依赖顺序。
- 展示发现的候选服务、能力、价格和是否被选择。
- 展示 Agent 选择或排除候选服务的唯一原因。
- 以时间线显示每个服务的支付与执行状态。
- 展示最终风险信号、总成本、耗时和采购凭证。

不负责：

- 保存私钥。
- 判断服务选择。
- 直接调用第三方 LLM。
- 伪造交易成功状态。

### TaskPlanner

职责：

- 接收 `goal`、`targetContract` 和 `maxBudget`。
- 将支持的合约风险调查目标归一为 `contract-risk-review`。
- 生成不包含服务商身份的能力依赖计划：
  1. `contract-source`
  2. `permission-scan`，依赖 `contract-source`
  3. `risk-explanation`，依赖前两项结果
- 把任务摘要、能力、依赖关系和预算约束交给 Buyer Orchestrator。

约束：

- P0 只支持 `contract-risk-review`，不宣称能够拆解任意任务。
- 使用确定性模板和校验规则，不让自由规划 LLM 决定能力、服务商或资金用途。
- 不读取钱包私钥，不创建支付授权，也不接触结算接口。
- 目标不明确、缺少合约地址、预算无效或任务超出范围时，必须在服务发现和签名前失败。
- 对相同的规范化输入必须生成相同的能力计划。

最小输出：

| 字段 | 含义 |
|---|---|
| `taskType` | 固定为 `contract-risk-review` |
| `goalSummary` | 用于 UI 展示的任务摘要 |
| `targetContract` | Monad Testnet 目标地址 |
| `maxBudget` | 本次任务总预算 |
| `capabilities` | 三项能力及其依赖关系 |

### Buyer Orchestrator

职责：

- 接收并校验 TaskPlanner 输出的能力计划。
- 加载服务目录。
- 将每项能力映射到健康且满足预算的候选服务。
- P0 按固定顺序组合 SourceLens、QuickScan、RiskExplain。
- P1 按能力、预算和健康状态选择 QuickScan 或 DeepScan。
- 为每个选中服务发起请求。
- 处理 402、签名、重试、结算和结果传递。
- 将每一步状态发送给 UI。

约束：

- 使用比赛专用低余额钱包。
- 单次任务最高预算由配置限制。
- 钱包在服务端加载并签名；用户点击一次开始任务后，不再依赖 MetaMask 等浏览器钱包逐笔确认。
- 不使用自由规划 LLM 控制任务拆解、服务选择或付款。
- 每次任务生成唯一 `requestId`，用于串联 UI、日志、支付授权和服务结果。
- 只有在尚未创建支付授权时，同一服务才允许自动重试一次。

### 首选 Demo 目标

| 项目 | 值 |
|---|---|
| 合约 | `TaskEscrow` |
| Monad Testnet 地址 | `0xd98bA903eD316fb0F3CCF8D4e840f1492618B9C4` |
| Sourcify | creation 与 runtime 均为 `exact_match` |
| 当前状态 | `paused()` 返回 `false` |

QuickScan 对该合约只输出可以定位到源码或 ABI 的控制信号：

- AccessControl 角色及角色授予/撤销入口。
- `PAUSER_ROLE` 控制的 `pause()`。
- `UNPAUSER_ROLE` 控制的 `unpause()`。
- `RESOLVER_ROLE` 控制的 `resolveDispute()`。

报告必须称这些结果为权限与可控性信号，不能把角色、暂停或争议处理能力直接等同于漏洞。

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

### 采购凭证

采购凭证是最终页面的核心证据组件。每个服务对应一行，数据必须来自实际执行状态，不允许为舞台效果手工填充。

| 字段 | 含义 |
|---|---|
| `requestId` | 本次任务标识 |
| `serviceId` | 服务标识 |
| `capability` | 被采购的能力 |
| `quotedPrice` | 402 返回的实际价格 |
| `decision` | `selected` 或 `excluded` |
| `decisionReason` | 选择或排除原因 |
| `payTo` | 实际收款地址 |
| `transactionHash` | 结算交易哈希 |
| `deliverySummary` | 服务交付摘要 |
| `evidenceCount` | 结果中可追溯证据数量 |

P0 固定三服务时，`decisionReason` 显示能力依赖顺序。P1 开启后，DeepScan 显示 `excluded: over_budget`；未被选择的服务不得生成 `payTo` 付款记录、交易哈希或交付结果。点击已选服务的交易哈希必须打开 Monad Testnet Explorer。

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
| `@x402/core` | `2.19.0`，2026-07-23 查询值 |
| `@x402/evm` | `2.19.0`，2026-07-23 查询值 |

比赛当天重新查询兼容版本并通过 lockfile 固定；不得在完成支付闭环后临时升级依赖。

### 网络硬边界

- 系统只注册 `eip155:10143`，不注册 Monad Mainnet。
- 启动预检通过 RPC `eth_chainId` 确认结果为 `0x279f`；不匹配则阻止任务开始。
- 402 中的 network 必须严格等于 `eip155:10143`，否则在签名前失败。
- 所有资产地址、`payTo`、Explorer 链接和交易证据都必须属于 Monad Testnet。
- 环境变量中不提供主网 RPC、主网资产地址或自动网络回退开关。
- UI 始终显示 `Monad Testnet · Chain ID 10143`，避免评委把测试资产误解为主网资金。

Monad 官方 x402 同时支持主网和测试网，但本参赛版本主动只实现测试网，以降低单人比赛中的资金与误操作风险。

### 单个服务状态机

```mermaid
stateDiagram-v2
    [*] --> discovered
    discovered --> requesting
    requesting --> payment_required: HTTP 402
    requesting --> pre_authorization_failed: error before authorization
    pre_authorization_failed --> requesting: at most one retry
    payment_required --> signing
    signing --> settling
    settling --> executing: settlement success
    executing --> completed: result received
    signing --> failed: signing failed before authorization
    settling --> payment_unknown: timeout or unknown result
    payment_unknown --> failed: preserve authorization, do not repay
    executing --> failed: result lost after settlement, do not repay
    completed --> [*]
```

UI 只有在收到真实支付结果和服务结果后才能显示完成。动画延迟可以帮助评委观察，但不得把模拟延迟当作链上确认。

### 重复扣款保护

P0 不实现复杂退款或恢复系统，但必须遵守以下停止规则：

1. 创建支付授权前的网络或服务发现错误，最多自动重试一次。
2. 一旦进入签名阶段，或已经产生支付授权，不得为同一个 `requestId` 和服务自动生成第二份授权。
3. 结算状态未知或长时间 pending 时，保留授权、金额、收款地址和交易证据，UI 停在 pending；不得通过重新付款“解决”不确定状态。
4. 已确认结算但服务结果丢失时，不得再次付款。P0 如实失败并要求人工恢复；服务结果缓存与幂等重放属于 P2。
5. 连续两次完整 Demo 是两个不同的 `requestId`，因此会产生两组预期付款；每个 `requestId` 内仍只能有三笔预期结算。

## P1 预算路由

TaskPlanner 为 `contract-risk-review` 输出三个能力：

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
| TaskPlanner 无法识别或任务超出范围 | 付款前停止，显示当前只支持合约风险调查 |
| Buyer USDC 不足 | 阻止签名，显示余额不足 |
| 402 内容与目录不一致 | 停止该服务，显示价格或收款地址异常 |
| SourceLens 未找到已验证源码 | 返回范围受限结果，不继续源码扫描 |
| QuickScan 在付款授权前失败 | 最多重试一次；仍失败则停止 |
| 已签名或已结算后结果丢失 | 保留付款证据并停止，不自动生成第二笔付款，不生成虚假报告 |
| LLM 超时或失败 | 使用确定性模板报告 |
| 单笔结算长时间 pending | UI 保持 pending，提供现有交易或授权证据，不重新付款 |
| P1 路由实现不稳定 | 切回 P0 固定三服务 |

## 安全边界

- 私钥只通过本地环境变量或受限密钥文件加载。
- 文档、日志、截图和 Git 历史不得包含私钥。
- Buyer 钱包只保留 Demo 所需的少量测试资产。
- 比赛钱包不得用于 Monad Mainnet，不向其中转入任何真实资产。
- 服务端日志不得记录私钥、原始签名请求或其他不必要敏感信息；只记录公开地址、`requestId`、金额、状态和交易标识。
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

1. TaskPlanner 对规范输入稳定生成三项能力和正确依赖，不包含服务商身份。
2. 不支持的任务在服务发现和签名前停止。
3. 单个付费接口完整经历 402、签名、结算和返回。
4. 三个不同 `payTo` 地址分别收到支付。
5. SourceLens 对已验证目标返回真实源码与 ABI。
6. QuickScan 对预先选定的目标稳定返回可见信号与证据。
7. RiskExplain 在有 LLM 和无 LLM 两种情况下都能生成报告。
8. Buyer Orchestrator 能连续完成整条链路。
9. UI 中的任务计划、状态、金额、地址和交易哈希与实际结果一致。
10. P1 路由能解释为什么排除 DeepScan。
11. 公网 URL 可以从无登录浏览器打开并完成演示。
12. 采购凭证中的报价、收款地址和交易哈希与实际执行一致。

## L0/L1/L2 准入

| 层级 | 证据要求 | 状态 |
|---|---|---|
| L0 基础可用 | RPC、Facilitator `/supported`、Sourcify、Node/npm/Foundry 和 x402 包版本 | 已通过 |
| L1 支付闭环 | 唯一 `requestId`、真实 402、服务端自主签名、Facilitator 结算、0.001 USDC 收款、受保护结果和 Explorer 交易 | 未执行 |
| L2 Demo 就绪 | 三个不同 `payTo` 的完整链路连续两次成功；每次任务恰好三笔预期结算且无重复扣款 | 未执行 |

L1 是开始三服务开发前的硬门槛；L2 是冻结参赛版本前的硬门槛。

## 当前可行性结论

截至 2026-07-23 已验证：

- 本机 Node.js、npm 和 Foundry 可用。
- Monad Testnet RPC 可访问并返回 Chain ID `10143`。
- x402 Facilitator 在线并声明支持 `eip155:10143` 的 `exact`。
- Sourcify 支持 Monad Testnet，且能够返回 exact-match 合约源码和 ABI。

尚未验证：

- 使用比赛专用钱包完成一次真实 x402 Testnet USDC 结算。

因此产品方向为 **Go**，支付闭环为比赛实现的第一道强制门槛。

## 官方参考

- Monad x402 指南：<https://docs.monad.xyz/guides/x402>
- Monad Testnet 信息：<https://docs.monad.xyz/developer-essentials/testnets>
- Sourcify Contract Lookup API：<https://docs.sourcify.dev/docs/api/>
