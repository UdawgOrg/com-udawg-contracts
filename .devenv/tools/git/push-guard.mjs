#!/usr/bin/env node

/** ==============================================================
 * 🚧 Push guard
 * ---------------------------------------------------------------
 * Refuses a push that would change or delete `main` or `develop`
 * on the remote. The `pre-push` hook pipes git's ref list into it:
 * one `<local ref> <local sha> <remote ref> <remote sha>` per line.
 * Creating one of those branches for the first time is allowed, so
 * a new repository can publish them. Every later change comes
 * through a pull request.
 *
 * HOW TO RUN:
 *   Called by `.husky/pre-push`; by hand:
 *   npm run git:push:guard < refs.txt
 *
 * ---------------------------------------------------------------
 * Copyright 2026 Astitv Singh <https://github.com/astitvsingh>.
 * SPDX-License-Identifier: Apache-2.0
 * ============================================================== */

/**
 * Blocks direct pushes to the protected branches.
 *
 * @module git-push-guard
 */

import { readFileSync } from "node:fs";
import { logError, logInfo } from "../../lib/tool-lib.mjs";

const PROTECTED = new Set(["refs/heads/main", "refs/heads/develop"]);

/**
 * Finds the protected branches a push would change or delete.
 *
 * @param {string} input - Lines git gives a `pre-push` hook.
 * @returns {string[]} Short branch names, for example `develop`.
 */
export function blockedBranches(input) {
  return input
    .split(/\r?\n/)
    .map((line) => line.trim().split(/\s+/))
    .filter(([, , remoteRef, remoteSha]) => {
      const isNew = /^0+$/.test(remoteSha ?? "");
      return PROTECTED.has(remoteRef) && !isNew;
    })
    .map(([, , remoteRef]) => remoteRef.replace("refs/heads/", ""));
}

const isMain = process.argv[1]?.replace(/\\/g, "/").endsWith("git/push-guard.mjs");
if (isMain) {
  const blocked = blockedBranches(readFileSync(0, "utf8"));
  if (blocked.length > 0) {
    logError(`Direct push to ${blocked.join(" and ")} refused.`);
    logInfo("Start a branch with npm run gf:feature:start and merge it through a pull request.");
    process.exit(1);
  }
}
