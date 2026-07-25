#!/usr/bin/env bash
set -euo pipefail

umask 077
script_dir="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
project_dir="$(cd "${script_dir}/.." && pwd)"
env_file="${project_dir}/.env.local"

read -rsp "SiliconFlow API key（输入不会显示）: " siliconflow_key
printf '\n'
if [[ -z "${siliconflow_key}" ]]; then
  echo "未写入：API key 不能为空。" >&2
  exit 1
fi

tmp_file="$(mktemp "${env_file}.tmp.XXXXXX")"
trap 'rm -f "${tmp_file}"' EXIT
if [[ -f "${env_file}" ]]; then
  awk '!/^SILICONFLOW_API_KEY=/ && !/^SILICONFLOW_BASE_URL=/' \
    "${env_file}" > "${tmp_file}"
fi
printf 'SILICONFLOW_API_KEY=%s\n' "${siliconflow_key}" >> "${tmp_file}"
printf 'SILICONFLOW_BASE_URL=https://api.siliconflow.cn/v1\n' >> "${tmp_file}"
chmod 600 "${tmp_file}"
mv "${tmp_file}" "${env_file}"
trap - EXIT
unset siliconflow_key

echo "SiliconFlow 密钥已安全写入 .env.local；未打印、未写入 Git。"
echo "下一步运行：pnpm siliconflow:models"
