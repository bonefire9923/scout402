# Scout402 部署与录屏 Runbook

## 目标

交付两套可相互兜底的展示：

1. 主展示：一段接近五分钟、包含三笔真实 Monad Testnet 结算的完整录屏。
2. 现场备用：可直接操作的 Scout402 UI，以及三笔 Monad Explorer 交易链接。

录屏不能使用伪造交易哈希、预写死报告或剪掉失败后重新模拟的过程。可以剪掉等待时间，但必须保留任务输入、Agent 拆解、三次成交、三张凭证和最终交付之间的连续关系。

## 服务端环境变量

部署环境必须配置以下变量，值从本机 `.env.local` 安全迁移，不写入仓库：

- `BUYER_PRIVATE_KEY`
- `BUYER_EXPECTED_ADDRESS`
- `BUYER_MAX_BUDGET_USDC`
- `SOURCE_LENS_PAY_TO`
- `QUICK_SCAN_PAY_TO`
- `RISK_EXPLAIN_PAY_TO`
- `MONAD_TESTNET_RPC_URL`
- `X402_FACILITATOR_URL`
- `SILICONFLOW_API_KEY`
- `SILICONFLOW_BASE_URL`
- `SILICONFLOW_MODEL`

`SILICONFLOW_API_KEY` 只存在于服务端。禁止使用 `NEXT_PUBLIC_` 前缀，禁止从浏览器直接请求硅基流动。

当前模型锁定为 `deepseek-ai/DeepSeek-V4-Pro`。部署前重新运行一次 `pnpm siliconflow:smoke`，确认账户仍可调用该模型。

## 录屏前硬门

按顺序执行，任一项失败都不开始录制：

```bash
pnpm test
pnpm typecheck
pnpm build
pnpm siliconflow:smoke
```

然后确认：

- Buyer 地址严格等于 `0xc6C889b7668B9fa357E4DD2a9f4cBC92daEe8912`；
- 网络严格等于 `eip155:10143`；
- Buyer 至少有 `0.003 Testnet USDC` 和非零 Testnet MON；
- Facilitator `/supported` 包含 `x402Version=2`、`scheme=exact`、`network=eip155:10143`；
- 目标合约有链上字节码，Sourcify 返回 `exact_match`；
- 三个服务使用三个不同收款地址；
- 浏览器缩放、窗口尺寸、字体和网络连接稳定；
- 先完成一次不录屏的真实彩排，并保存三笔交易哈希。

## 推荐录屏结构

总时长目标为 4 分 35 秒到 4 分 50 秒，给播放操作留出余量。

| 时间 | 画面 | 口播重点 |
| --- | --- | --- |
| 0:00–0:25 | Hero 与任务输入 | Agent 将成为市场上自主交易的参与者 |
| 0:25–0:55 | 输入目标、地址、预算 | 只告诉 Agent 目标，不指定服务 |
| 0:55–1:25 | AI Planner 三步拆解 | 分别寻找更专注的能力，提高整体交付质量 |
| 1:25–2:50 | 三项服务依次成交 | 每项先返回 402，Agent 校验后签名并结算 |
| 2:50–3:35 | 三张交易凭证 | 三个服务、三个收款方、三笔链上证据 |
| 3:35–4:20 | 风险报告与源码证据 | 模型负责表达，确定性引擎负责事实与边界 |
| 4:20–4:45 | Explorer 与结尾 | 从调用工具跨越到自主采购服务 |

## 录制要求

- 使用 Kooha 录制，目标 1080p、30 fps；关闭通知、聊天弹窗和桌面敏感信息。
- 正式录制关闭麦克风、开启系统声音。录制前必须在 Kooha 设置页再次目视确认，不能沿用测试录制的音轨配置。
- 浏览器只保留 Scout402 与 Monad Explorer 标签页。
- 不展示终端中的 `.env.local`，不展示 API Key 或私钥。
- 点击启动后避免移动鼠标遮挡关键状态。
- 任务开始后由演示者按结果出现的节奏主动向下滚动：依次展示协议轨迹、三张交易凭证、风险报告与 Explorer 链接；必要时再向上回到规划结果。
- 如果真实结算等待较长，可以后期压缩空白等待，但不改变事件顺序。
- Explorer 链接至少打开一笔，另外两笔保留在 UI 中可点击验证。
- 成片同时导出高码率主文件和一个兼容播放的 H.264 备份。
- 成片可以短于五分钟；现场讲解需要展开时直接暂停视频，不为凑时长保留无信息的等待画面。

## 失败策略

- 模型失败：展示 `deterministic-fallback`，说明交易与证据链不依赖单一模型。
- RPC 失败：切换到已验证的备用 Monad Testnet RPC 后重新完整录制，不拼接假成功。
- Facilitator 失败：停止付款，保留错误截图，恢复后重新录制。
- 某笔交易失败：不得继续生成“全部结算”的结果；恢复资金或网络后重新跑完整任务。
- 现场视频无法播放：立即切到本地 UI，再用已保存的 Explorer 链接证明三笔真实交易。

## 交付清单

- 主录屏文件；
- H.264 备用文件；
- 三笔交易哈希与 Explorer URL；
- 一张最终报告截图；
- 本地可运行构建；
- 部署 URL；
- 无密钥的仓库版本；
- 比赛现场口播稿与 30 秒故障切换话术。
