import { access, cp, mkdir, rm } from "node:fs/promises";
import { resolve } from "node:path";

const projectDir = process.cwd();
const openNextDir = resolve(projectDir, ".open-next");
const distDir = resolve(projectDir, "dist");
const serverDir = resolve(distDir, "server");
const hostingDir = resolve(distDir, ".openai");
const bundledWorker = process.argv[2]
  ? resolve(projectDir, process.argv[2])
  : null;

if (!bundledWorker) {
  throw new Error("Missing Wrangler-bundled Worker path");
}

await access(bundledWorker);

await rm(distDir, { recursive: true, force: true });
await mkdir(serverDir, { recursive: true });
await mkdir(hostingDir, { recursive: true });
await cp(bundledWorker, resolve(serverDir, "index.js"));
await cp(resolve(openNextDir, "assets"), resolve(distDir, "assets"), {
  recursive: true,
});
await cp(
  resolve(projectDir, ".openai", "hosting.json"),
  resolve(hostingDir, "hosting.json"),
);
