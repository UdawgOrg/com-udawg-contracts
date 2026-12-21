#!/usr/bin/env node

/** ==============================================================
 * 📌 Slither image digest (`contracts:static:digest`)
 * ---------------------------------------------------------------
 * Pulls a Slither image tag (default
 * `trailofbits/eth-security-toolbox:latest`) and prints its
 * `name@sha256:…` digest, so `DEFAULT_SLITHER_IMAGE` in
 * `static-check.mjs` can be bumped to a pinned value. It changes
 * no file.
 *
 * HOW TO RUN:
 *   npm run contracts:static:digest
 *   npm run contracts:static:digest -- trailofbits/eth-security-toolbox:nightly
 *
 * ---------------------------------------------------------------
 * Copyright 2026 Astitv Singh <https://github.com/astitvsingh>.
 * Author: Astitv Singh <https://github.com/astitvsingh>
 * SPDX-License-Identifier: Apache-2.0
 * ============================================================== */

/**
 * npm script `contracts:static:digest`.
 *
 * @module contracts-static-digest
 */

import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  boxBanner,
  boxDone,
  forwardedArgs,
  logError,
  logGo,
  logOk,
  run,
} from "../../lib/tool-lib.mjs";

/** Tag that is resolved when no argument is given. */
export const DEFAULT_SLITHER_TAG = "trailofbits/eth-security-toolbox:latest";

/**
 * Picks the repo digest for an image name out of `RepoDigests`.
 *
 * @param {string[]} repoDigests - `docker image inspect` `RepoDigests` entries.
 * @param {string} tag - The image reference that was pulled (`name[:tag]`).
 * @returns {string | null} `name@sha256:…`, or null when none matches.
 */
export function pickRepoDigest(repoDigests, tag) {
  const name = tag.replace(/:[^/:]+$/, "");
  const match = repoDigests.find((d) => {
    const repo = d.split("@")[0];
    return (repo === name || repo.endsWith(`/${name}`)) && /@sha256:[0-9a-f]{64}$/.test(d);
  });
  return match ? `${name}@${match.split("@")[1]}` : null;
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  boxBanner("📌  contracts:static:digest");
  const tag = forwardedArgs()[0] || DEFAULT_SLITHER_TAG;
  if (!/^[\w./:-]+$/.test(tag)) {
    logError(`Not an image reference: ${tag}`);
    process.exit(1);
  }
  try {
    logGo(`Pulling ${tag}`);
    run(`docker pull ${tag}`);
    const raw = run(`docker image inspect --format "{{json .RepoDigests}}" ${tag}`, {
      inherit: false,
    });
    const digest = pickRepoDigest(JSON.parse(raw), tag);
    if (!digest) {
      logError(`No sha256 repo digest found for ${tag}: ${raw}`);
      process.exit(1);
    }
    logOk(digest);
    boxDone("contracts:static:digest");
  } catch (error) {
    logError(`Could not resolve ${tag}: ${error instanceof Error ? error.message : String(error)}`);
    process.exit(1);
  }
}
