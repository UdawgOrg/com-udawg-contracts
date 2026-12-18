#!/usr/bin/env node
/** ==============================================================
 * 🌱 Env init
 * ---------------------------------------------------------------
 * Creates the real env files in `./.envs/` from their committed
 * samples: `.envs/<name>.sample` → `.envs/<name>`. An existing
 * real file is never overwritten. `{{NAME}}` tokens are filled
 * from `com-udawg-infra/.env.local-data` (written by
 * `npm run staging:data:up`) when it exists; tokens with no value
 * stay as they are and are listed. `--dry-run` only reports, and
 * `--quiet` prints nothing when there is nothing to do (used by
 * `prepare`). It never fails an install: a missing `.envs/` is a
 * skip.
 *
 * HOW TO RUN:
 *   npm run env:init
 *   npm run env:init -- --dry-run
 *
 * ---------------------------------------------------------------
 * Copyright 2026 Astitv Singh <https://github.com/astitvsingh>.
 * SPDX-License-Identifier: Apache-2.0
 * ============================================================== */

/**
 * npm script `env:init` — creates real env files from the samples.
 *
 * @module env-init
 *
 * @example
 * //   npm run env:init
 */

import { existsSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { ENV_DIR, SAMPLE_SUFFIX, fillTokens, listEnvFiles, readPairs } from "../../lib/env-lib.mjs";
import {
  boxBanner,
  boxDone,
  forwardedArgs,
  logGo,
  logInfo,
  logOk,
  logSkip,
  repoRoot,
} from "../../lib/tool-lib.mjs";

/** Where `npm run staging:data:up` writes the local data-tier passwords. */
export const LOCAL_DATA_FILE = path.join(
  path.basename(repoRoot) === "com-udawg-infra"
    ? repoRoot
    : path.join(path.dirname(repoRoot), "com-udawg-infra"),
  ".env.local-data",
);

/**
 * Creates the missing real env files.
 *
 * @param {{ root: string, dataFile: string, dryRun: boolean }} options - Where to work.
 * @returns {{ created: string[], kept: string[], missing: string[] }} What happened.
 */
export function initEnvFiles(options) {
  const { samples } = listEnvFiles(options.root);
  const values = existsSync(options.dataFile)
    ? readPairs(readFileSync(options.dataFile, "utf8"))
    : {};
  const created = [];
  const kept = [];
  const missing = new Set();
  for (const sample of samples) {
    const name = sample.slice(0, -SAMPLE_SUFFIX.length);
    const target = path.join(options.root, ENV_DIR, name);
    if (existsSync(target)) {
      kept.push(name);
      continue;
    }
    const filled = fillTokens(
      readFileSync(path.join(options.root, ENV_DIR, sample), "utf8"),
      values,
    );
    filled.missing.forEach((token) => missing.add(token));
    if (!options.dryRun) {
      writeFileSync(target, filled.text);
    }
    created.push(name);
  }
  return { created, kept, missing: [...missing].sort() };
}

/**
 * Runs `env:init` with the flags on argv.
 *
 * @returns {void}
 */
function main() {
  const args = forwardedArgs();
  const quiet = args.includes("--quiet");
  const dryRun = args.includes("--dry-run");
  if (!existsSync(path.join(repoRoot, ENV_DIR))) {
    if (!quiet) {
      logSkip(`No ${ENV_DIR}/ folder here; nothing to create.`);
    }
    return;
  }
  const result = initEnvFiles({ root: repoRoot, dataFile: LOCAL_DATA_FILE, dryRun });
  if (quiet && result.created.length === 0) {
    return;
  }
  boxBanner("🌱 env init");
  for (const name of result.created) {
    logGo(`${dryRun ? "would create" : "created"} ${ENV_DIR}/${name}`);
  }
  if (result.kept.length > 0) {
    logSkip(`kept ${String(result.kept.length)} existing file(s); env:init never overwrites`);
  }
  if (result.missing.length > 0) {
    logInfo(
      `Unfilled tokens: ${result.missing.join(", ")}. Run npm run staging:data:up in com-udawg-infra, then delete the file and run env:init again, or edit it by hand.`,
    );
  }
  logOk(`${String(result.created.length)} file(s) ${dryRun ? "to create" : "created"}.`);
  boxDone("env init");
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main();
}
