#!/usr/bin/env bash
set -euo pipefail

build_private_key="0x$(printf '11%.0s' {1..32})"

export BUYER_PRIVATE_KEY="${build_private_key}"
export BUYER_EXPECTED_ADDRESS="0x4444444444444444444444444444444444444444"
export BUYER_MAX_BUDGET_USDC="0.01"
export SOURCE_LENS_PAY_TO="0x1111111111111111111111111111111111111111"
export QUICK_SCAN_PAY_TO="0x2222222222222222222222222222222222222222"
export RISK_EXPLAIN_PAY_TO="0x3333333333333333333333333333333333333333"
export MONAD_TESTNET_RPC_URL="https://10143.rpc.thirdweb.com"
export X402_FACILITATOR_URL="https://x402-facilitator.molandak.org"
export SILICONFLOW_API_KEY="build-placeholder-not-a-secret"
export SILICONFLOW_BASE_URL="https://api.siliconflow.cn/v1"
export SILICONFLOW_MODEL="deepseek-ai/DeepSeek-V4-Pro"

node node_modules/@opennextjs/cloudflare/dist/cli/index.js build

sites_bundle_dir="$(mktemp -d /tmp/scout402-sites-bundle.XXXXXX)"
trap 'rm -rf -- "${sites_bundle_dir}"' EXIT

# OpenNext intentionally leaves its server output for Wrangler to finish
# bundling. Sites executes dist/server/index.js directly, so shipping the
# intermediate OpenNext entrypoint leaves CommonJS `require()` calls in an ESM
# Worker and crashes every request with Cloudflare 1101.
node node_modules/wrangler/bin/wrangler.js deploy \
  --dry-run \
  --outdir "${sites_bundle_dir}" \
  --config wrangler.jsonc

node scripts/stage-sites-build.mjs "${sites_bundle_dir}/worker.js"
