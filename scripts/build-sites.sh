#!/usr/bin/env bash
set -euo pipefail

build_private_key="0x$(printf '11%.0s' {1..32})"

BUYER_PRIVATE_KEY="${build_private_key}" \
BUYER_EXPECTED_ADDRESS="0x4444444444444444444444444444444444444444" \
BUYER_MAX_BUDGET_USDC="0.01" \
SOURCE_LENS_PAY_TO="0x1111111111111111111111111111111111111111" \
QUICK_SCAN_PAY_TO="0x2222222222222222222222222222222222222222" \
RISK_EXPLAIN_PAY_TO="0x3333333333333333333333333333333333333333" \
MONAD_TESTNET_RPC_URL="https://10143.rpc.thirdweb.com" \
X402_FACILITATOR_URL="https://x402-facilitator.molandak.org" \
SILICONFLOW_API_KEY="build-placeholder-not-a-secret" \
SILICONFLOW_BASE_URL="https://api.siliconflow.cn/v1" \
SILICONFLOW_MODEL="deepseek-ai/DeepSeek-V4-Pro" \
pnpm opennextjs-cloudflare build

pnpm site:stage
