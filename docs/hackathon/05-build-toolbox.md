# Scout402 比赛开发工具箱

**用途：** 比赛开发和故障排查时快速决定“用什么、何时用、什么不要加”。
**原则：** Monad 官方文档是网络、地址和协议行为的唯一事实来源；第三方 skill 只作为检查清单。

## P0 直接采用

| 能力 | 用途 | 比赛用法 |
|---|---|---|
| Monad x402 v2 | 三个服务按次收费 | 固定 `exact`；每个服务真实经历 402、签名、结算和交付 |
| Monad x402 Facilitator | 验证并代付 Gas 完成结算 | 启动时请求 `/supported`；不通过就禁止开始任务 |
| Monad Testnet RPC | 网络保护和合约只读数据 | 必须返回 Chain ID `10143`；不匹配时在签名前停止 |
| Sourcify API | 已验证源码与 ABI | SourceLens 获取 exact-match 源码；失败时只使用当天带时间戳缓存 |
| viem | 地址、RPC、服务端签名和余额读取 | 使用比赛专用低余额 Buyer 钱包，不引入浏览器钱包弹窗 |
| RPC 并发或 Batch | 缩短合约事实读取时间 | 独立 `eth_call` 使用 `Promise.all`；P0 不部署索引器 |
| Monad Testnet Explorer | 公开交易证据 | 采购凭证中的交易哈希直接链接到测试网浏览器 |

## 启动预检

每次启动和上台前依次检查：

1. RPC `eth_chainId` 严格等于 `0x279f`。
2. Facilitator `/supported` 包含 `eip155:10143` 与 `exact`。
3. 当前 USDC 地址与官方 Testnet 文档一致。
4. Buyer 钱包地址可解析，测试网 USDC 余额覆盖本次预算。
5. 三个 `payTo` 地址合法、互不相同。
6. Demo 合约存在字节码，Sourcify 仍能返回已验证源码。
7. 任一网络、资产或报价不匹配都在创建支付授权前终止。

## AI 开发辅助

### `llms-full.txt`

将 [Monad 完整 Agent 文档](https://docs.monad.xyz/llms-full.txt) 作为 Codex、Hermes 等开发 Agent 的检索上下文，用于查找：

- 当前测试网参数；
- x402 SDK 和 Facilitator 请求格式；
- RPC、交易和 Gas 故障排查；
- Monad 特有的开发注意事项。

它是开发资料，不进入 Scout402 运行时。关键地址、依赖版本和 Facilitator 支持必须在比赛当天向官方来源重新确认。

### Devnads MONSKILLS

[MONSKILLS](https://skills.devnads.com) 只选择性使用：

| Skill | 采用方式 |
|---|---|
| `addresses` | 用作地址与 `eth_getCode` 校验清单 |
| `scaffold` | 参考 Next.js 目录和 TypeScript `ES2020` 以上配置 |
| `tooling-and-infra` | 查找 Testnet RPC、Explorer 和备用提供商 |
| `gas` | 仅在直接部署合约或发送链上交易时检查 Gas Limit |
| `why-monad` | 只帮助起草演讲话术，所有性能数字回到官方文档验证 |

不要采用：

- `wallet` 和 `wallet-integration`：会引入 Safe 审批或浏览器钱包逐笔确认，削弱 Agent 自主采购。
- `indexer`：三笔交易不值得增加云服务、部署和排障成本。
- 一键生成整套项目：不得覆盖已锁定的产品边界和支付状态机。

## P1 与未来路线

- P1 只增加四选三确定性预算路由，不接入新协议。
- x402 `upto` 适合未来按 Token 或计算量计费，本次继续使用更稳的 `exact`。
- ERC-8004 可在未来提供服务身份、发现和信誉。比赛版本不接入尚未验证的注册表地址。

对外可以这样表达：

> x402 让 Agent 能够付款；未来 ERC-8004 让 Agent 能够被发现和被信任。Scout402 负责把任务拆解、服务选择、支付与验收连接成一次可验证的自主采购。

## 明确不采用

- Monad Mainnet、主网资产或自动主网回退；
- MPP 与 x402 双协议；
- 链上服务注册表；
- 声誉、质押、仲裁和退款；
- 为三笔交易部署索引器；
- 用 LLM 决定任务类型、付款对象或资金用途。

## 官方来源

- [Monad Developer Essentials](https://docs.monad.xyz/developer-essentials)
- [Monad Testnet 信息](https://docs.monad.xyz/developer-essentials/testnets)
- [Monad x402 指南](https://docs.monad.xyz/guides/x402)
- [Monad Agentic Payments](https://docs.monad.xyz/tooling-and-infra/agentic-payments)
- [Monad 性能最佳实践](https://docs.monad.xyz/developer-essentials/best-practices)
- [Monad ERC-8004 指南](https://docs.monad.xyz/guides/erc-8004)
