# Scout402 证据记录

本文件只记录公开信息、验证结果和交易证据。不得记录私钥、助记词、API Key 或完整签名材料。

## 2026-07-23 可行性检查

| 检查项 | 结果 |
|---|---|
| Node.js | `v22.22.2` |
| npm | `10.9.7` |
| Foundry | `1.7.1` |
| Monad Mainnet RPC | 成功返回 chain ID `143` |
| Monad Testnet RPC | 成功返回 chain ID `10143` 和最新区块 |
| x402 Facilitator `/supported` | 在线 |
| Testnet `exact` | Facilitator 声明支持 `eip155:10143` |
| Testnet `upto` | Facilitator 声明支持 `eip155:10143` |
| Sourcify Monad Mainnet | 支持 |
| Sourcify Monad Testnet | 支持 |
| Sourcify 合约查询 | 已从 Monad Testnet exact-match 合约取回源码文件和 ABI |
| 真实 x402 USDC 结算 | 未执行；比赛实现 Gate 1 |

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
| Buyer | 未生成 | 比赛前按规则准备 |
| SourceLens 收款 | 未生成 | 比赛前按规则准备 |
| QuickScan 收款 | 未生成 | 比赛前按规则准备 |
| DeepScan 收款 | 未生成 | 仅 P1 需要 |
| RiskExplain 收款 | 未生成 | 比赛前按规则准备 |

## Demo 合约

| 项目 | 值 |
|---|---|
| 合约地址 | 未选定 |
| 网络 | Monad Testnet |
| Sourcify 匹配 | 未验证 |
| 预期可见信号 | 未验证 |
| 最后检查时间 | 未检查 |

## Gate 1：首次真实支付

| 项目 | 值 |
|---|---|
| 执行时间 | 未执行 |
| 服务 | 未执行 |
| 价格 | 未执行 |
| Buyer 地址 | 未执行 |
| 收款地址 | 未执行 |
| 交易哈希 | 未执行 |
| Explorer 链接 | 未执行 |
| 受保护结果 | 未执行 |

## 最终完整 Demo

| 项目 | SourceLens | QuickScan / DeepScan | RiskExplain |
|---|---|---|---|
| 价格 | 未执行 | 未执行 | 未执行 |
| 收款地址 | 未执行 | 未执行 | 未执行 |
| 交易哈希 | 未执行 | 未执行 | 未执行 |
| Explorer 链接 | 未执行 | 未执行 | 未执行 |
| 服务结果 | 未执行 | 未执行 | 未执行 |

| 总体验收 | 值 |
|---|---|
| Demo commit | 未生成 |
| 最后完整验证时间 | 未执行 |
| 连续成功次数 | `0` |
| 总成本 | 未执行 |
| 总耗时 | 未执行 |
| P1 路由状态 | 未实现 |
| 备用视频 | 未录制 |

