import { readFile } from "node:fs/promises";
import { resolve } from "node:path";

import { discoverSiliconFlowModels } from "../src/lib/siliconflow.ts";

const envPath = resolve(process.cwd(), ".env.local");
const envText = await readFile(envPath, "utf8");
const env = Object.fromEntries(
  envText
    .split(/\r?\n/)
    .filter((line) => line && !line.startsWith("#") && line.includes("="))
    .map((line) => {
      const separator = line.indexOf("=");
      return [line.slice(0, separator), line.slice(separator + 1)];
    }),
);
const apiKey = env.SILICONFLOW_API_KEY;
if (!apiKey) {
  throw new Error(
    "SILICONFLOW_API_KEY 未配置；先运行 scripts/configure-siliconflow.sh",
  );
}

const models = await discoverSiliconFlowModels({
  apiKey,
  baseUrl:
    env.SILICONFLOW_BASE_URL ?? "https://api.siliconflow.cn/v1",
});
for (const model of models.sort((left, right) => left.localeCompare(right))) {
  process.stdout.write(`${model}\n`);
}
