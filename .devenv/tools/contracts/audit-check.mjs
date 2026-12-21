#!/usr/bin/env node

/** ==============================================================
 * 🛡️ Pre-audit contract & compiler invariant verifier (`CONTRACTS-02`)
 * ---------------------------------------------------------------
 * Verifies the compiled `udawg-v2` artifacts, ABIs, migrations,
 * and deployments book against locked invariants before external audit
 * and multisig/hardware-wallet deployment (D17, D22, D23):
 * - Compiler D17: `tron-solc 0.8.26`, optimizer 200, Cancun, viaIR
 * - D22 non-pausable: zero pause/unpause/paused/blacklist ABI items
 * - Zero fund-sweep / ownership-drain functions on v2 contracts
 * - D23 non-payable: zero `payable` ABI entries on `TRC20Stakeable`
 * - Numbered migration sequence (`001`..`005`) and deployment-book shape
 *
 * Read-only: does not sign, broadcast, or deploy anything.
 *
 * HOW TO RUN:
 *   npm run contracts:audit:check
 *
 * ---------------------------------------------------------------
 * Copyright 2026 Astitv Singh <https://github.com/astitvsingh>.
 * Author: Astitv Singh <https://github.com/astitvsingh>
 * SPDX-License-Identifier: Apache-2.0
 * ============================================================== */

/**
 * npm script `contracts:audit:check`.
 *
 * @module contracts-audit-check
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { boxBanner, boxDone, logError, logOk, repoRoot } from "../../lib/tool-lib.mjs";
import { COMPILER, buildInfoOf, deployableContracts } from "./lib.mjs";

const PAUSABLE_PATTERN = /^(pause|unpause|paused|setPaused|freeze|unfreezeAccount|blacklist)$/i;
const SWEEP_PATTERN =
  /^(sweep|withdrawAll|emergencyWithdraw|drain|rescue|transferOwnership|renounceOwnership)$/i;
const EXPECTED_MIGRATIONS = [
  "001-udawg-v2-token.ts",
  "002-udawg-v2-locker.ts",
  "003-udawg-v2-reserve.ts",
  "004-udawg-v2-bind.ts",
  "005-udawg-v2-open.ts",
];

/**
 * Inspects a compiled contract ABI array for D22 non-pausability, zero fund-sweep
 * functions, and (for locker/token contracts) zero payable entrypoints.
 *
 * @param {string} contractName - Contract name under audit.
 * @param {Array<{ type?: string, name?: string, stateMutability?: string }>} abi - Compiled ABI items.
 * @param {{ forbidPayable?: boolean }} [options] - Check options.
 * @returns {string[]} List of human-readable invariant violations (empty when passing).
 */
export function auditContractAbi(contractName, abi, options = {}) {
  /** @type {string[]} */
  const errors = [];
  if (!Array.isArray(abi) || abi.length === 0) {
    return [`${contractName}: missing or empty ABI`];
  }

  for (const item of abi) {
    const itemName = typeof item?.name === "string" ? item.name : "";
    if (itemName !== "" && PAUSABLE_PATTERN.test(itemName)) {
      errors.push(
        `${contractName}: disallowed pause/freeze ABI member "${itemName}" (violates D22)`,
      );
    }
    if (itemName !== "" && SWEEP_PATTERN.test(itemName)) {
      errors.push(`${contractName}: disallowed sweep/ownership ABI member "${itemName}"`);
    }
    if (options.forbidPayable && item?.stateMutability === "payable") {
      errors.push(
        `${contractName}: unexpected payable ${item.type ?? "item"} "${itemName || "fallback"}"`,
      );
    }
  }
  return errors;
}

/**
 * Verifies a build-info compiler entry matches locked D17 compiler settings.
 *
 * @param {string} contractName - Contract name.
 * @param {{ solcVersion?: string, input?: { settings?: Record<string, unknown> } }} buildInfo - Hardhat build-info JSON.
 * @returns {string[]} List of mismatched compiler settings.
 */
export function auditCompilerSettings(contractName, buildInfo) {
  /** @type {string[]} */
  const errors = [];
  const solcVersion = typeof buildInfo?.solcVersion === "string" ? buildInfo.solcVersion : "";
  if (!solcVersion.startsWith("0.8.26")) {
    errors.push(`${contractName}: expected solc 0.8.26, found "${solcVersion}"`);
  }
  const settings = buildInfo?.input?.settings ?? {};
  const opt = /** @type {{ enabled?: unknown, runs?: unknown }} */ (settings.optimizer ?? {});
  if (opt.enabled !== true || opt.runs !== COMPILER.optimizer.runs) {
    errors.push(`${contractName}: optimizer must be enabled with runs=${COMPILER.optimizer.runs}`);
  }
  if (settings.evmVersion !== COMPILER.evmVersion) {
    errors.push(
      `${contractName}: expected evmVersion=${COMPILER.evmVersion}, found "${String(settings.evmVersion)}"`,
    );
  }
  if (settings.viaIR !== COMPILER.viaIR) {
    errors.push(`${contractName}: viaIR must be ${String(COMPILER.viaIR)}`);
  }
  return errors;
}

/**
 * Runs the full local pre-audit verification suite against artifacts,
 * build-info, migrations, and deployment address books.
 *
 * @param {string} [rootDir] - Repository root directory.
 * @returns {{ ok: boolean, checkedContracts: string[], errors: string[] }} Verification summary.
 */
export function runAuditChecks(rootDir = repoRoot) {
  /** @type {string[]} */
  const errors = [];
  /** @type {string[]} */
  const checkedContracts = [];

  for (const contract of deployableContracts()) {
    const artifactPath = path.join(rootDir, "artifacts", contract.source, `${contract.name}.json`);
    if (!fs.existsSync(artifactPath)) {
      errors.push(`${contract.name}: artifact missing at ${artifactPath}`);
      continue;
    }
    const artifact = JSON.parse(fs.readFileSync(artifactPath, "utf8"));
    const buildInfo = buildInfoOf(contract);

    errors.push(...auditCompilerSettings(contract.name, buildInfo));
    errors.push(
      ...auditContractAbi(contract.name, artifact.abi, {
        forbidPayable: contract.name === "TRC20Stakeable" || contract.name === "UdawgV2",
      }),
    );
    checkedContracts.push(contract.name);
  }

  for (const required of ["UdawgV2", "TronStakeV2", "TRC20Stakeable"]) {
    if (!checkedContracts.includes(required)) {
      errors.push(`Missing compiled deployable v2 contract artifact: ${required}`);
    }
  }

  const migrationsDir = path.join(rootDir, "migrations");
  for (const fileName of EXPECTED_MIGRATIONS) {
    if (!fs.existsSync(path.join(migrationsDir, fileName))) {
      errors.push(`Missing numbered migration script: migrations/${fileName}`);
    }
  }

  const mainnetPath = path.join(rootDir, "deployments", "mainnet.json");
  if (!fs.existsSync(mainnetPath)) {
    errors.push("Missing deployments/mainnet.json");
  } else {
    const mainnet = JSON.parse(fs.readFileSync(mainnetPath, "utf8"));
    if (mainnet.contracts?.UdawgV1 !== "TFLBD1LgA9aqeJqiiUnHAd9q3CUpqvop3k") {
      errors.push("deployments/mainnet.json: UdawgV1 address mismatch");
    }
  }

  return { ok: errors.length === 0, checkedContracts, errors };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  boxBanner("▶️  contracts:audit:check");
  const result = runAuditChecks();
  if (!result.ok) {
    for (const err of result.errors) {
      logError(err);
    }
    process.exit(1);
  }
  for (const contractName of result.checkedContracts) {
    logOk(`${contractName}: D17 compiler + D22 non-pausable + zero-sweep invariants passed`);
  }
  boxDone("contracts:audit:check");
}
