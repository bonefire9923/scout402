import { describe, expect, it } from "vitest";

import { scanPermissionRisks } from "./quick-scan";

const TARGET = "0xd98bA903eD316fb0F3CCF8D4e840f1492618B9C4";

describe("scanPermissionRisks", () => {
  it("finds explainable privileged-control signals with source evidence", () => {
    const result = scanPermissionRisks(
      {
        address: TARGET,
        sourceFiles: [
          {
            path: "src/TaskEscrow.sol",
            content: [
              "contract TaskEscrow is AccessControl, Pausable {",
              "  function pause() external onlyRole(PAUSER_ROLE) {",
              "    _pause();",
              "  }",
              "  function resolveDispute(uint256 taskId) external onlyRole(ARBITER_ROLE) {",
              "    _resolve(taskId);",
              "  }",
              "  function setAdmin(address next) external onlyRole(DEFAULT_ADMIN_ROLE) {",
              "    grantRole(DEFAULT_ADMIN_ROLE, next);",
              "  }",
              "}",
            ].join("\n"),
          },
        ],
        abi: [
          { type: "function", name: "pause" },
          { type: "function", name: "resolveDispute" },
        ],
      },
      { now: () => new Date("2026-07-25T07:40:00Z") },
    );

    expect(result).toEqual(
      expect.objectContaining({
        serviceId: "quick-scan",
        address: TARGET,
        engine: "deterministic-source-rules-v1",
        scannedAt: "2026-07-25T07:40:00.000Z",
        summary: {
          high: 2,
          medium: 1,
          low: 0,
          total: 3,
        },
      }),
    );
    expect(result.signals.map(({ id }) => id)).toEqual([
      "role-management",
      "dispute-resolution",
      "emergency-pause",
    ]);
    expect(result.signals[0]).toEqual(
      expect.objectContaining({
        severity: "high",
        classification: "privileged-control-surface",
      }),
    );
    expect(result.signals[0].evidence).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          file: "src/TaskEscrow.sol",
          line: 1,
          snippet: expect.stringContaining("AccessControl"),
        }),
        expect.objectContaining({
          line: 9,
          snippet: expect.stringContaining("grantRole"),
        }),
      ]),
    );
  });

  it("does not label a clean contract as vulnerable", () => {
    const result = scanPermissionRisks({
      address: TARGET,
      sourceFiles: [
        {
          path: "src/Counter.sol",
          content:
            "contract Counter { uint256 public value; function increment() external { value++; } }",
        },
      ],
      abi: [{ type: "function", name: "increment" }],
    });

    expect(result.signals).toEqual([]);
    expect(result.summary).toEqual({
      high: 0,
      medium: 0,
      low: 0,
      total: 0,
    });
    expect(result.disclaimer).toContain("signals");
    expect(result.disclaimer).not.toContain("vulnerable");
  });

  it("requires verified source files", () => {
    expect(() =>
      scanPermissionRisks({
        address: TARGET,
        sourceFiles: [],
        abi: [],
      }),
    ).toThrow("verified source files");
  });
});
