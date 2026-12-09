#!/usr/bin/env node

/** ==============================================================
 * 👀 GitHub run watch
 * ---------------------------------------------------------------
 * Finds the latest run of `--workflow` (default ci.yml) for `--ref`
 * (a branch or a tag such as v0.1.0, default the current branch),
 * waits until it ends, and exits non-zero unless it passed. Use it
 * for push and tag runs such as release.yml; a pull request's checks
 * use `npm run gh:pr:checks -- <n> --watch`.
 *
 * HOW TO RUN:
 *   npm run gh:run:watch -- --workflow release.yml --ref v0.1.0
 *   npm run gh:run:watch
 *
 * ---------------------------------------------------------------
 * Copyright 2026 Astitv Singh <https://github.com/astitvsingh>.
 * Author: Astitv Singh <https://github.com/astitvsingh>
 * SPDX-License-Identifier: Apache-2.0
 * ============================================================== */

/**
 * npm script `gh:run:watch` — wait for a workflow run on a branch or tag.
 *
 * @module gh-run-watch
 */

import {
  boxBanner,
  boxDone,
  forwardedArgs,
  logError,
  logInfo,
  logOk,
  run,
  sleep,
} from "../../../lib/tool-lib.mjs";

const args = forwardedArgs();

/**
 * Reads the value after a flag.
 *
 * @param {string} flag - Flag name.
 * @returns {string} Value, or "" when absent.
 */
function option(flag) {
  const at = args.indexOf(flag);
  return at === -1 ? "" : String(args[at + 1] ?? "");
}

/**
 * Finds the latest run of a workflow for a ref and watches it.
 *
 * @param {string} workflow - Workflow file name.
 * @param {string} ref - Branch or tag name.
 * @returns {Promise<number>} Exit code.
 */
export async function watchWorkflow(workflow, ref) {
  let latest = null;
  for (let attempt = 0; attempt < 12 && !latest; attempt += 1) {
    const listed = JSON.parse(
      run(
        `gh run list --workflow ${JSON.stringify(workflow)} --branch ${JSON.stringify(ref)} --limit 1 --json databaseId,url,status,conclusion`,
        { inherit: false },
      ) || "[]",
    );
    latest = listed[0] ?? null;
    if (!latest) {
      logInfo(`no ${workflow} run for ${ref} yet; waiting 10s`);
      await sleep(10_000);
    }
  }
  if (!latest) {
    logError(`no ${workflow} run found for ${ref}`);
    return 1;
  }
  logInfo(latest.url);
  try {
    run(`gh run watch ${latest.databaseId} --exit-status --interval 15`);
    logOk(`${workflow} passed for ${ref}`);
    return 0;
  } catch {
    logError(`${workflow} did not pass for ${ref}: ${latest.url}`);
    return 1;
  }
}

boxBanner("👀 gh:run:watch");
const workflow = option("--workflow") || "ci.yml";
const ref = option("--ref") || run("git branch --show-current", { inherit: false });
const code = await watchWorkflow(workflow, ref);
if (code === 0) {
  boxDone("gh:run:watch");
}
process.exitCode = code;
