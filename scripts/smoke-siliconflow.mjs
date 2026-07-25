import { readFile } from "node:fs/promises";
import { resolve } from "node:path";

import { SiliconFlowClient } from "../src/lib/siliconflow.ts";

const envText = await readFile(resolve(process.cwd(), ".env.local"), "utf8");
const env = Object.fromEntries(
  envText
    .split(/\r?\n/)
    .filter((line) => line && !line.startsWith("#") && line.includes("="))
    .map((line) => {
      const separator = line.indexOf("=");
      return [line.slice(0, separator), line.slice(separator + 1)];
    }),
);
if (!env.SILICONFLOW_API_KEY || !env.SILICONFLOW_MODEL) {
  throw new Error("SiliconFlow key/model configuration is incomplete");
}

const client = new SiliconFlowClient({
  apiKey: env.SILICONFLOW_API_KEY,
  baseUrl: env.SILICONFLOW_BASE_URL ?? "https://api.siliconflow.cn/v1",
  model: env.SILICONFLOW_MODEL,
});
const result = await client.completeJson({
  system: "Return one JSON object only.",
  user: 'Return {"status":"ok","role":"Scout402 Planner"} without extra facts.',
});
process.stdout.write(
  `${JSON.stringify({ model: client.model, response: result })}\n`,
);
