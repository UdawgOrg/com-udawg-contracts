#!/usr/bin/env node
/** ==============================================================
 * 🔎 Env check
 * ---------------------------------------------------------------
 * Checks the `./.envs/` layout. It always checks the committed
 * samples, so it gives the same answer on a fresh clone and in
 * GitHub Actions:
 *   - all five samples exist;
 *   - every variable has a full boxed doc block (What, Required,
 *     Values, Default, Recommended, Usage);
 *   - every key in a sample is listed in `.env.sample`;
 *   - no sample holds a secret-looking value;
 *   - real files are gitignored and never tracked.
 * Real files (`.envs/.env*` without `.sample`) are checked only
 * when they exist: unknown keys fail, and required keys that are
 * still empty or placeholders are reported as warnings. It needs
 * no network. Part of `npm run check`.
 *
 * HOW TO RUN:
 *   npm run env:check
 *
 * ---------------------------------------------------------------
 * Copyright 2026 Astitv Singh <https://github.com/astitvsingh>.
 * SPDX-License-Identifier: Apache-2.0
 * ============================================================== */

/**
 * npm script `env:check` — checks the env samples and local env files.
 *
 * @module env-check
 *
 * @example
 * //   npm run env:check
 */

import { spawnSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import {
  ENV_DIR,
  MASTER_SAMPLE,
  REQUIRED_SAMPLES,
  docProblems,
  isUnfilledRequired,
  listEnvFiles,
  parseEnvFile,
  secretProblem,
} from "../../lib/env-lib.mjs";
import { boxBanner, boxDone, logError, logInfo, logOk, repoRoot } from "../../lib/tool-lib.mjs";

/**
 * Runs git in the repository and returns its output, or `null` when git is unavailable.
 *
 * @param {string} root - The repository root.
 * @param {string[]} args - git arguments.
 * @returns {{ status: number | null, out: string } | null} The result.
 */
function git(root, args) {
  const result = spawnSync("git", ["-C", root, ...args], { encoding: "utf8" });
  if (result.error) {
    return null;
  }
  return { status: result.status, out: String(result.stdout ?? "").trim() };
}

/**
 * Checks one repository's env files.
 *
 * @param {string} root - The repository root.
 * @returns {{ errors: string[], warnings: string[], keys: number }} The findings.
 */
export function checkEnv(root) {
  const errors = [];
  const warnings = [];
  const { samples, real } = listEnvFiles(root);
  for (const name of REQUIRED_SAMPLES) {
    if (!samples.includes(name)) {
      errors.push(`${ENV_DIR}/${name} is missing`);
    }
  }
  const read = (name) => parseEnvFile(readFileSync(path.join(root, ENV_DIR, name), "utf8"));
  const master = samples.includes(MASTER_SAMPLE) ? read(MASTER_SAMPLE) : [];
  const known = new Set(master.map((entry) => entry.key));
  for (const sample of samples) {
    const seen = new Set();
    for (const entry of read(sample)) {
      const where = `${ENV_DIR}/${sample}:${String(entry.line)} ${entry.key}`;
      if (seen.has(entry.key)) {
        errors.push(`${where}: listed twice`);
      }
      seen.add(entry.key);
      for (const problem of docProblems(entry)) {
        errors.push(`${where}: doc block ${problem}`);
      }
      const secret = secretProblem(entry);
      if (secret) {
        errors.push(`${where}: ${secret}`);
      }
      if (sample !== MASTER_SAMPLE && !known.has(entry.key)) {
        errors.push(`${where}: not listed in ${MASTER_SAMPLE}`);
      }
    }
  }
  const tracked = git(root, ["ls-files", "--", ENV_DIR]);
  if (tracked && tracked.status === 0) {
    for (const file of tracked.out.split("\n").filter(Boolean)) {
      if (!file.endsWith(".sample")) {
        errors.push(`${file} is tracked by git; real env files must never be committed`);
      }
    }
  }
  const ignored = git(root, ["check-ignore", "-q", "--no-index", `${ENV_DIR}/.env.local`]);
  if (ignored && ignored.status === 1) {
    errors.push(
      `${ENV_DIR}/.env.local is not gitignored; add ${ENV_DIR}/* and !${ENV_DIR}/*.sample`,
    );
  }
  const sampleIgnored = git(root, [
    "check-ignore",
    "-q",
    "--no-index",
    `${ENV_DIR}/${MASTER_SAMPLE}`,
  ]);
  if (sampleIgnored && sampleIgnored.status === 0) {
    errors.push(`${ENV_DIR}/${MASTER_SAMPLE} is gitignored; samples must be committed`);
  }
  for (const name of real) {
    for (const entry of read(name)) {
      if (!known.has(entry.key)) {
        errors.push(
          `${ENV_DIR}/${name}:${String(entry.line)} ${entry.key}: not listed in ${MASTER_SAMPLE}`,
        );
      } else if (isUnfilledRequired(entry)) {
        warnings.push(
          `${ENV_DIR}/${name}: ${entry.key} is required and still empty or a placeholder`,
        );
      }
    }
  }
  return { errors, warnings, keys: known.size };
}

/**
 * Runs `env:check` in this repository.
 *
 * @returns {void}
 */
function main() {
  boxBanner("🔎 env check");
  if (!existsSync(path.join(repoRoot, ENV_DIR))) {
    logError(`No ${ENV_DIR}/ folder. Add the five samples (see com-udawg-infra manuals/KT.md).`);
    process.exit(1);
  }
  const { errors, warnings, keys } = checkEnv(repoRoot);
  for (const warning of warnings) {
    logInfo(warning);
  }
  if (errors.length > 0) {
    for (const error of errors) {
      logError(error);
    }
    process.exit(1);
  }
  logOk(`${String(keys)} documented key(s); samples are clean.`);
  boxDone("env check");
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main();
}
