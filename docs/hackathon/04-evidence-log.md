# Scout402 证据记录

本文件只记录公开信息、验证结果和交易证据。不得记录私钥、助记词、API Key 或完整签名材料。

## 2026-07-23 可行性检查

| 检查项 | 结果 |
|---|---|
| Node.js | `v22.22.2` |
| npm | `10.9.7` |
| Foundry | `1.7.1` |
| `@x402/core` npm latest | `2.19.0` |
| `@x402/evm` npm latest | `2.19.0` |
| Monad Testnet RPC | 成功返回 chain ID `10143` 和最新区块 |
| x402 Facilitator `/supported` | 在线 |
| Testnet `exact` | Facilitator 声明支持 `eip155:10143` |
| Testnet `upto` | Facilitator 声明支持 `eip155:10143` |
| Sourcify Monad Testnet | 支持 |
| Sourcify 合约查询 | 已从 Monad Testnet exact-match 合约取回源码文件和 ABI |
| 真实 x402 USDC 结算 | 未执行；比赛实现 Gate 1 |

包版本是 2026-07-23 的查询结果；比赛当天必须重新确认兼容版本并以实际 lockfile 为准。

## 2026-07-24 比赛网络决策

| 项目 | 决策 |
|---|---|
| 唯一比赛网络 | Monad Testnet |
| Chain ID | `10143` / `0x279f` |
| CAIP-2 Network | `eip155:10143` |
| 资产性质 | Testnet USDC 与 Testnet MON，无真实价值 |
| 主网配置 | 不创建 |
| 主网交易 | 禁止 |
| 网络不匹配 | 在付款签名前停止 |
| 对外表述 | “测试网真实链上结算”，不得称为“主网支付” |

## 公开配置

| 项目 | 当前值 |
|---|---|
| Monad Testnet chain ID | `10143` |
| CAIP-2 network | `eip155:10143` |
| Testnet RPC | `https://testnet-rpc.monad.xyz` |
| Testnet Explorer | `https://testnet.monadscan.com` |
| x402 Facilitator | `https://x402-facilitator.molandak.org` |
| Testnet USDC | `0x534b2f3A21130d7a60830c2Df862319e593943A3` |
| Sourcify contract API | `https://sourcify.dev/server/v2/contract/10143/{address}?fields=all` |

## 比赛钱包公开地址

| 角色 | 地址 | 状态 |
|---|---|---|
| Buyer | `0x4b33DB2E5baFb77eF031CAC8ea4874908F906a4c` | 已生成；待领取 Testnet USDC |
| SourceLens 收款 | `0x947aF030f2740654df40CfC779f57fd2075471f0` | 已生成 |
| QuickScan 收款 | `0x4AAaF94C2b34b54d8BB0BE27101bcde8b92D4BD9` | 已生成 |
| DeepScan 收款 | 未生成 | 仅 P1 需要 |
| RiskExplain 收款 | `0xe49c5eCE69B1F8bE2e7a0b889c16E59c872AC875` | 已生成 |

## Demo 合约

| 项目 | 值 |
|---|---|
| 合约名 | `TaskEscrow` |
| 合约地址 | `0xd98bA903eD316fb0F3CCF8D4e840f1492618B9C4` |
| 网络 | Monad Testnet |
| 链上字节码 | 存在，查询响应约 18,350 bytes |
| Sourcify 匹配 | creation 与 runtime 均为 `exact_match` |
| 源码入口 | `src/TaskEscrow.sol`、`src/interfaces/ITaskEscrow.sol` |
| 预期可见信号 | 角色管理、暂停/恢复特权、争议处理特权 |
| 当前暂停状态 | `paused()` 返回 `false` |
| Sourcify 链接 | <https://sourcify.dev/server/v2/contract/10143/0xd98bA903eD316fb0F3CCF8D4e840f1492618B9C4?fields=all> |
| Explorer 链接 | <https://testnet.monadscan.com/address/0xd98bA903eD316fb0F3CCF8D4e840f1492618B9C4> |
| 最后检查时间 | 2026-07-23 |

以上只证明合约包含可解释的权限与可控性信号，不证明存在可利用漏洞。

## L0/L1/L2 状态

| 层级 | 状态 | 核心证据 |
|---|---|---|
| L0 基础可用 | 已通过 | RPC、Facilitator `/supported`、Sourcify、本地工具与 npm 包版本 |
| L1 支付闭环 | 未执行 | 待补唯一 `requestId`、402、自主签名、0.001 USDC 结算、收款、结果和交易链接 |
| L2 Demo 就绪 | 未执行 | 待补两次完整运行、三个不同 `payTo`、每次恰好三笔结算、意外重复付款为 `0` |

## Gate 1：首次真实支付

| 项目 | 值 |
|---|---|
| 执行时间 | 未执行 |
| `requestId` | 未执行 |
| Chain ID | 未执行；必须为 `10143` |
| 服务 | 未执行 |
| 价格 | 未执行 |
| Buyer 地址 | 未执行 |
| 收款地址 | 未执行 |
| 交易哈希 | 未执行 |
| Explorer 链接 | 未执行 |
| 受保护结果 | 未执行 |
| 签名方式 | 未执行；必须为服务端低余额钱包自主签名 |
| 浏览器钱包弹窗 | 未执行；预期为 `0` |
| 该任务授权数量 | 未执行；预期为 `1` |
| 该任务结算数量 | 未执行；预期为 `1` |
| 意外重复付款 | 未执行；预期为 `0` |

## 最终完整 Demo

| 项目 | SourceLens | QuickScan / DeepScan | RiskExplain |
|---|---|---|---|
| 价格 | 未执行 | 未执行 | 未执行 |
| 收款地址 | 未执行 | 未执行 | 未执行 |
| 交易哈希 | 未执行 | 未执行 | 未执行 |
| Explorer 链接 | 未执行 | 未执行 | 未执行 |
| 服务结果 | 未执行 | 未执行 | 未执行 |

## 任务拆解证据

| 项目 | 值 |
|---|---|
| 用户调查目标 | 未执行 |
| 规范化任务类型 | 未执行；预期 `contract-risk-review` |
| 能力计划 | 未执行；预期 `contract-source → permission-scan → risk-explanation` |
| 能力数量 | 未执行；预期 `3` |
| 计划是否包含服务商名称 | 未执行；预期“否” |
| 不支持任务是否在付款前拒绝 | 未验证 |

## 采购凭证与公开提交

| 项目 | 值 |
|---|---|
| 公共前端 URL | 未部署 |
| 公开 GitHub URL | https://github.com/bonefire9923/scout402 |
| MOJO 项目 URL | 未提交 |
| Logo | 未创建 |
| 预览图片 | 未创建 |
| 项目简介 | 未提交 |
| 采购凭证 requestId | 未执行 |
| 凭证服务行数 | 未执行；P0 预期 `3`，P1 预期 `4` |
| 报价与 402 一致 | 未验证 |
| 收款地址与交易一致 | 未验证 |
| 排除原因可见 | 未执行；仅 P1 需要 |

| 总体验收 | 值 |
|---|---|
| Demo commit | 未生成 |
| Demo network | Monad Testnet；待运行时再次确认 |
| 最后完整验证时间 | 未执行 |
| 连续成功次数 | `0` |
| 第一次运行 `requestId` | 未执行 |
| 第二次运行 `requestId` | 未执行 |
| 每次运行预期结算数 | 未执行；预期为 `3` |
| 意外重复付款 | 未执行；预期为 `0` |
| 总成本 | 未执行 |
| 总耗时 | 未执行 |
| P1 路由状态 | 未实现 |
| 备用视频 | 未录制 |
