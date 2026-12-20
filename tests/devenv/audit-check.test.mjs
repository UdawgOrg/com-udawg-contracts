/** ==============================================================
 * 🧪 contracts:audit:check unit tests (`CONTRACTS-02`)
 * ---------------------------------------------------------------
 * Verifies compiled `UdawgV2`, `TronStakeV2`, and `TRC20Stakeable`
 * invariants plus negative-case checks for pause, fund-sweep,
 * payable-locker, and compiler mismatches.
 *
 * HOW TO RUN:
 *   npm run vitest:run
 *
 * ---------------------------------------------------------------
 * Copyright 2026 Astitv Singh <https://github.com/astitvsingh>.
 * Author: Astitv Singh <https://github.com/astitvsingh>
 * SPDX-License-Identifier: Apache-2.0
 * ============================================================== */

import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  auditCompilerSettings,
  auditContractAbi,
  runAuditChecks,
} from "../../.devenv/tools/contracts/audit-check.mjs";
import { trc20StakeableAbi, tronStakeV2Abi, udawgV2Abi } from "../../src/abi/index.js";

describe("contracts:audit:check pre-audit invariants", () => {
  it("verifies exported v2 ABIs enforce D22 non-pausability, zero sweep, and non-payable constraints", () => {
    expect(auditContractAbi("UdawgV2", udawgV2Abi, { forbidPayable: true })).toEqual([]);
    expect(auditContractAbi("TRC20Stakeable", trc20StakeableAbi, { forbidPayable: true })).toEqual(
      [],
    );
    expect(auditContractAbi("TronStakeV2", tronStakeV2Abi, { forbidPayable: false })).toEqual([]);
  });

  it("passes all D17/D22/D23 and migration checks against compiled repo artifacts", () => {
    if (!fs.existsSync(path.resolve("artifacts/contracts/udawg-v2/UdawgV2.sol/UdawgV2.json"))) {
      return;
    }
    const outcome = runAuditChecks();
    expect(outcome.ok).toBe(true);
    expect(outcome.errors).toEqual([]);
    expect(outcome.checkedContracts).toEqual(
      expect.arrayContaining(["TRC20Stakeable", "TronStakeV2", "UdawgV2"]),
    );
  });

  it("flags pause(), sweep(), or unexpected payable entries on restricted contracts", () => {
    const errs = auditContractAbi(
      "TRC20Stakeable",
      [
        { type: "function", name: "pause", stateMutability: "nonpayable" },
        { type: "function", name: "sweep", stateMutability: "nonpayable" },
        { type: "function", name: "stake", stateMutability: "payable" },
      ],
      { forbidPayable: true },
    );
    expect(errs).toHaveLength(3);
  });

  it("flags wrong compiler version, optimizer runs, evmVersion, or viaIR settings", () => {
    const errs = auditCompilerSettings("UdawgV2", {
      solcVersion: "0.8.24",
      input: {
        settings: {
          optimizer: { enabled: true, runs: 100 },
          evmVersion: "paris",
          viaIR: false,
        },
      },
    });
    expect(errs).toHaveLength(4);
  });
});
