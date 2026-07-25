import { MONAD_TESTNET } from "./network";

type FetchLike = typeof fetch;

type JsonRpcResponse<T> = {
  error?: {
    code: number;
    message: string;
  };
  result?: T;
};

type SourcifySource = {
  content?: unknown;
};

type SourcifyContract = {
  abi?: unknown;
  address?: unknown;
  chainId?: unknown;
  creationMatch?: unknown;
  match?: unknown;
  runtimeMatch?: unknown;
  sources?: Record<string, SourcifySource>;
  verifiedAt?: unknown;
};

export type SourceFile = {
  path: string;
  content: string;
};

export type SourceLensResult = {
  serviceId: "source-lens";
  address: string;
  network: typeof MONAD_TESTNET.network;
  verificationStatus: string;
  creationMatch: string | null;
  runtimeMatch: string | null;
  verifiedAt: string | null;
  inspectedAt: string;
  sourceFileCount: number;
  sourceFiles: SourceFile[];
  abi: unknown[];
  bytecode: {
    exists: true;
    sizeBytes: number;
  };
};

type InspectContractSourceOptions = {
  fetch?: FetchLike;
  now?: () => Date;
  rpcUrl: string;
  sourcifyBaseUrl?: string;
};

function requireEvmAddress(address: string) {
  if (!/^0x[0-9a-fA-F]{40}$/.test(address)) {
    throw new Error("SourceLens requires a valid EVM contract address");
  }
}

async function rpcCall<T>(
  fetcher: FetchLike,
  rpcUrl: string,
  id: number,
  method: string,
  params: unknown[],
): Promise<T> {
  const response = await fetcher(rpcUrl, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      jsonrpc: "2.0",
      id,
      method,
      params,
    }),
  });

  if (!response.ok) {
    throw new Error(`Monad RPC ${method} failed with HTTP ${response.status}`);
  }

  const payload = (await response.json()) as JsonRpcResponse<T>;
  if (payload.error || payload.result === undefined) {
    throw new Error(
      `Monad RPC ${method} failed: ${payload.error?.message ?? "missing result"}`,
    );
  }

  return payload.result;
}

function requireText(value: unknown, fallback: string) {
  return typeof value === "string" && value.length > 0 ? value : fallback;
}

function optionalText(value: unknown) {
  return typeof value === "string" && value.length > 0 ? value : null;
}

export async function inspectContractSource(
  address: string,
  options: InspectContractSourceOptions,
): Promise<SourceLensResult> {
  requireEvmAddress(address);

  const fetcher = options.fetch ?? fetch;
  const sourcifyBaseUrl =
    options.sourcifyBaseUrl?.replace(/\/$/, "") ?? "https://sourcify.dev/server";
  const sourcifyUrl = `${sourcifyBaseUrl}/v2/contract/${MONAD_TESTNET.chainId}/${address}?fields=all`;

  const [chainIdHex, bytecode, sourcifyResponse] = await Promise.all([
    rpcCall<string>(fetcher, options.rpcUrl, 1, "eth_chainId", []),
    rpcCall<string>(fetcher, options.rpcUrl, 2, "eth_getCode", [
      address,
      "latest",
    ]),
    fetcher(sourcifyUrl, {
      headers: { accept: "application/json" },
    }),
  ]);

  const chainId = Number(chainIdHex);
  if (chainId !== MONAD_TESTNET.chainId) {
    throw new Error(
      `SourceLens network mismatch: expected Monad Testnet ${MONAD_TESTNET.chainId}, received ${chainIdHex}`,
    );
  }

  if (!/^0x[0-9a-fA-F]+$/.test(bytecode) || bytecode === "0x") {
    throw new Error(`SourceLens found no deployed bytecode at ${address}`);
  }

  if (sourcifyResponse.status === 404) {
    throw new Error(`Contract ${address} is not verified by Sourcify`);
  }

  if (!sourcifyResponse.ok) {
    throw new Error(
      `Sourcify request failed with HTTP ${sourcifyResponse.status}`,
    );
  }

  const contract = (await sourcifyResponse.json()) as SourcifyContract;
  const sourceFiles = Object.entries(contract.sources ?? {})
    .filter(
      (entry): entry is [string, { content: string }] =>
        typeof entry[1]?.content === "string",
    )
    .map(([path, source]) => ({
      path,
      content: source.content,
    }))
    .sort((left, right) => (left.path < right.path ? -1 : 1));

  if (sourceFiles.length === 0) {
    throw new Error(`Sourcify returned no verified source files for ${address}`);
  }

  return {
    serviceId: "source-lens",
    address,
    network: MONAD_TESTNET.network,
    verificationStatus: requireText(contract.match, "verified"),
    creationMatch: optionalText(contract.creationMatch),
    runtimeMatch: optionalText(contract.runtimeMatch),
    verifiedAt: optionalText(contract.verifiedAt),
    inspectedAt: (options.now ?? (() => new Date()))().toISOString(),
    sourceFileCount: sourceFiles.length,
    sourceFiles,
    abi: Array.isArray(contract.abi) ? contract.abi : [],
    bytecode: {
      exists: true,
      sizeBytes: (bytecode.length - 2) / 2,
    },
  };
}
