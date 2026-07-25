#!/usr/bin/env bash
set -euo pipefail

umask 077
script_dir="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
project_dir="$(cd "${script_dir}/.." && pwd)"
env_file="${project_dir}/.env.local"
expected_address="0xc6C889b7668B9fa357E4DD2a9f4cBC92daEe8912"

read -rsp "测试网 Buyer 私钥（输入不会显示）: " buyer_key
printf '\n'
if [[ "${buyer_key}" =~ ^0x[0-9a-fA-F]{40}$ ]]; then
  echo "未写入：你输入的是钱包地址，不是私钥。请从 MetaMask 的“账户详情 → 显示私钥”中复制。" >&2
  exit 1
fi
if [[ "${buyer_key}" =~ ^[0-9a-fA-F]{64}$ ]]; then
  buyer_key="0x${buyer_key}"
fi
if [[ ! "${buyer_key}" =~ ^0x[0-9a-fA-F]{64}$ ]]; then
  echo "未写入：私钥应为 64 个十六进制字符（可带 0x 前缀），不要输入钱包地址或助记词。" >&2
  exit 1
fi

actual_address="$(
  SCOUT402_BUYER_KEY="${buyer_key}" node --input-type=module -e \
    'import { privateKeyToAccount } from "viem/accounts";
     process.stdout.write(privateKeyToAccount(process.env.SCOUT402_BUYER_KEY).address);'
)"
if [[ "${actual_address,,}" != "${expected_address,,}" ]]; then
  unset buyer_key
  echo "未写入：该私钥对应 ${actual_address}，不是比赛 Buyer ${expected_address}。" >&2
  exit 1
fi

tmp_file="$(mktemp "${env_file}.tmp.XXXXXX")"
trap 'rm -f "${tmp_file}"' EXIT
if [[ -f "${env_file}" ]]; then
  awk '!/^BUYER_PRIVATE_KEY=/ && !/^BUYER_EXPECTED_ADDRESS=/' \
    "${env_file}" > "${tmp_file}"
fi
printf 'BUYER_PRIVATE_KEY=%s\n' "${buyer_key}" >> "${tmp_file}"
printf 'BUYER_EXPECTED_ADDRESS=%s\n' "${expected_address}" >> "${tmp_file}"
chmod 600 "${tmp_file}"
mv "${tmp_file}" "${env_file}"
trap - EXIT
unset buyer_key

echo "Buyer 已校验为 ${expected_address}，私钥已安全写入 .env.local。"
