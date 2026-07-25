import { describe, expect, it, vi } from "vitest";

import { inspectContractSource } from "./source-lens";

const TARGET = "0xd98bA903eD316fb0F3CCF8D4e840f1492618B9C4";

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });
}

function createFetch({
  chainId = "0x279f",
  bytecode = "0x6001600055",
  sourcifyStatus = 200,
}: {
  chainId?: string;
  bytecode?: string;
  sourcifyStatus?: number;
} = {}) {
  return vi.fn(async (input: string | URL | Request, init?: RequestInit) => {
    const url = String(input);

    if (url === "https://rpc.example") {
      const payload = JSON.parse(String(init?.body)) as {
        id: number;
        method: string;
      };

      if (payload.method === "eth_chainId") {
        return jsonResponse({ jsonrpc: "2.0", id: payload.id, result: chainId });
      }

      if (payload.method === "eth_getCode") {
        return jsonResponse({
          jsonrpc: "2.0",
          id: payload.id,
          result: bytecode,
        });
      }
    }

    if (
      url ===
      `https://sourcify.example/v2/contract/10143/${TARGET}?fields=all`
    ) {
      return jsonResponse(
        {
          address: TARGET,
          chainId: "10143",
          match: "exact_match",
          creationMatch: "exact_match",
          runtimeMatch: "exact_match",
          verifiedAt: "2026-07-21T11:38:58Z",
          abi: [
            {
              type: "function",
              name: "pause",
              stateMutability: "nonpayable",
              inputs: [],
              outputs: [],
            },
          ],
          sources: {
            "src/TaskEscrow.sol": {
              content:
                "contract TaskEscrow { function pause() external onlyRole(PAUSER_ROLE) {} }",
            },
            "src/interfaces/ITaskEscrow.sol": {
              content: "interface ITaskEscrow { function pause() external; }",
            },
          },
        },
        sourcifyStatus,
      );
    }

    throw new Error(`Unexpected fetch: ${url}`);
  });
}

describe("inspectContractSource", () => {
  it("returns evidence-backed source, ABI, and bytecode metadata", async () => {
    const fetch = createFetch();

    const result = await inspectContractSource(TARGET, {
      fetch,
      rpcUrl: "https://rpc.example",
      sourcifyBaseUrl: "https://sourcify.example",
      now: () => new Date("2026-07-25T07:30:00Z"),
    });

    expect(result).toEqual(
      expect.objectContaining({
        address: TARGET,
        network: "eip155:10143",
        verificationStatus: "exact_match",
        sourceFileCount: 2,
        verifiedAt: "2026-07-21T11:38:58Z",
        inspectedAt: "2026-07-25T07:30:00.000Z",
        bytecode: {
          exists: true,
          sizeBytes: 5,
        },
      }),
    );
    expect(result.abi).toEqual([
      expect.objectContaining({ type: "function", name: "pause" }),
    ]);
    expect(result.sourceFiles).toEqual([
      {
        path: "src/TaskEscrow.sol",
        content:
          "contract TaskEscrow { function pause() external onlyRole(PAUSER_ROLE) {} }",
      },
      {
        path: "src/interfaces/ITaskEscrow.sol",
        content: "interface ITaskEscrow { function pause() external; }",
      },
    ]);
  });

  it("stops when the RPC is not Monad Testnet", async () => {
    await expect(
      inspectContractSource(TARGET, {
        fetch: createFetch({ chainId: "0x1" }),
        rpcUrl: "https://rpc.example",
        sourcifyBaseUrl: "https://sourcify.example",
      }),
    ).rejects.toThrow("network mismatch");
  });

  it("rejects an address with no deployed bytecode", async () => {
    await expect(
      inspectContractSource(TARGET, {
        fetch: createFetch({ bytecode: "0x" }),
        rpcUrl: "https://rpc.example",
        sourcifyBaseUrl: "https://sourcify.example",
      }),
    ).rejects.toThrow("no deployed bytecode");
  });

  it("reports an unverified Sourcify target clearly", async () => {
    await expect(
      inspectContractSource(TARGET, {
        fetch: createFetch({ sourcifyStatus: 404 }),
        rpcUrl: "https://rpc.example",
        sourcifyBaseUrl: "https://sourcify.example",
      }),
    ).rejects.toThrow("not verified by Sourcify");
  });

  it("rejects malformed contract addresses before making requests", async () => {
    const fetch = createFetch();

    await expect(
      inspectContractSource("not-an-address", {
        fetch,
        rpcUrl: "https://rpc.example",
        sourcifyBaseUrl: "https://sourcify.example",
      }),
    ).rejects.toThrow("valid EVM contract address");
    expect(fetch).not.toHaveBeenCalled();
  });
});
