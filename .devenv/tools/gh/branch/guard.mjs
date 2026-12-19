#!/usr/bin/env node

/** ==============================================================
 * 🚨 Branch guard (GitHub Actions)
 * ---------------------------------------------------------------
 * Fails when a push to `main` or `develop` was forced, or when its
 * head commit has no merged pull request into that branch. The
 * `branch-guard` workflow runs it, so GitHub tells the person who
 * pushed. It runs after the push and can't undo it: on private
 * repositories of GitHub Free this is the alarm, not the lock.
 * Reads `GITHUB_REPOSITORY`, `GITHUB_REF_NAME`, `GITHUB_SHA`,
 * `BRANCH_CREATED`, `BRANCH_DELETED` and `BRANCH_FORCED`.
 *
 * HOW TO RUN:
 *   npm run gh:branch:guard
 *
 * ---------------------------------------------------------------
 * Copyright 2026 Astitv Singh <https://github.com/astitvsingh>.
 * SPDX-License-Identifier: Apache-2.0
 * ============================================================== */

/**
 * Reports pushes that skipped the pull request.
 *
 * @module gh-branch-guard
 */

import { setTimeout as sleep } from "node:timers/promises";
import { logError, logInfo, logOk, logSkip, run } from "../../../lib/tool-lib.mjs";

/**
 * Finds the merged pull request that brought a commit into a branch.
 *
 * @param {{ number: number, merged_at: string | null, base: { ref: string } }[]} pulls - Pull requests of the commit.
 * @param {string} branch - Branch that received the push.
 * @returns {number | undefined} Pull request number.
 */
export function mergedPull(pulls, branch) {
  return pulls.find((pull) => pull.merged_at && pull.base.ref === branch)?.number;
}

/**
 * Turns the lookup attempts into the job's result, so an API outage is
 * not reported as a push that skipped the pull request.
 *
 * @param {number | undefined} found - Merged pull request number, if any.
 * @param {boolean} answered - Whether at least one attempt got a reply from GitHub.
 * @returns {"merged" | "direct" | "unchecked"} `merged` passes; `direct` and `unchecked` fail.
 */
export function guardVerdict(found, answered) {
  if (found !== undefined) return "merged";
  return answered ? "direct" : "unchecked";
}

const isMain = process.argv[1]?.replace(/\\/g, "/").endsWith("gh/branch/guard.mjs");
if (isMain) {
  const { GITHUB_REPOSITORY: repo, GITHUB_REF_NAME: branch, GITHUB_SHA: sha } = process.env;
  if (!repo || !branch || !sha) {
    logError("GITHUB_REPOSITORY, GITHUB_REF_NAME and GITHUB_SHA are required.");
    process.exit(1);
  }
  if (process.env.BRANCH_CREATED === "true") {
    logSkip(`${branch} was just created.`);
    process.exit(0);
  }
  if (process.env.BRANCH_DELETED === "true") {
    logError(`${branch} was deleted. Restore it from its last commit.`);
    process.exit(1);
  }
  if (process.env.BRANCH_FORCED === "true") {
    logError(`${branch} was force-pushed to ${sha}.`);
    process.exit(1);
  }
  // GitHub can link a fresh merge commit to its pull request a little late.
  const ATTEMPTS = 5;
  let found;
  let answered = false;
  let lastError = "";
  for (let attempt = 1; attempt <= ATTEMPTS && found === undefined; attempt += 1) {
    if (attempt > 1) await sleep(5000);
    try {
      const pulls = run(`gh api repos/${repo}/commits/${sha}/pulls`, { inherit: false });
      found = mergedPull(JSON.parse(pulls), branch);
      answered = true;
    } catch (error) {
      lastError = error instanceof Error ? error.message : String(error);
      logInfo(`Attempt ${attempt} failed: ${lastError}`);
    }
  }
  const verdict = guardVerdict(found, answered);
  if (verdict === "unchecked") {
    logError(`Could not check ${sha} on ${branch}: all ${ATTEMPTS} GitHub API calls failed.`);
    logInfo(`Last error: ${lastError}`);
    logInfo("This is not a finding about the push. Re-run the job once the API answers.");
    process.exit(1);
  }
  if (verdict === "direct") {
    logError(`${sha} reached ${branch} without a merged pull request.`);
    logInfo("Check who pushed it, then revert it through a pull request if it doesn't belong.");
    process.exit(1);
  }
  logOk(`${branch} moved through pull request #${found}.`);
}
