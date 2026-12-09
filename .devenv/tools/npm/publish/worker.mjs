#!/usr/bin/env node

/** ==============================================================
 * 🏭 Publish worker
 * ---------------------------------------------------------------
 * Non-interactive publish-if-missing for CI and release pipelines.
 * Publishes the current `package.json` version only when that
 * exact spec is absent from the registry. Resolves an apt dist-tag
 * from registry state (or `NPM_DIST_TAG`) so lower versions never
 * fail npm's implicit `latest` rule. Adds `--provenance` on
 * GitHub Actions unless `REPO_PRIVATE=true`: npm refuses
 * provenance from a private repository, so a private repo
 * publishes through Trusted Publishing without it. Safe to re-run:
 * already-published versions skip.
 * A `"private": true` package (a template repo) is never published:
 * the worker logs a skip and exits 0, so the GitHub Release in
 * release.yml still goes out green.
 *
 * HOW TO RUN:
 *   npm run npm:publish:worker
 *   NPM_DIST_TAG=line-v0 npm run npm:publish:worker
 *   node .devenv/tools/npm/publish/worker.mjs
 *
 * ---------------------------------------------------------------
 * Copyright 2025-2026 © Astitv Singh <https://github.com/astitvsingh>.
 * Author: Astitv Singh <https://github.com/astitvsingh>
 * SPDX-License-Identifier: Apache-2.0
 * ============================================================== */

/**
 * npm script `npm:publish:worker` — non-interactive publish-if-missing (CI).
 *
 * @module npm-publish-worker
 *
 * @example
 * // From CI / `npm:release` after a successful build:
 * //   npm run npm:publish:worker
 */

import fs from "node:fs";
import path from "node:path";
import {
  boxBanner,
  boxDone,
  logError,
  logGo,
  logInfo,
  logOk,
  logSkip,
  packageSpecExistsOnRegistry,
  readPackageIdentity,
  repoRoot,
  run,
} from "../../../lib/tool-lib.mjs";
import { listPublishedVersions } from "../listPublishedVersions.mjs";
import { resolvePublishDistTag } from "../resolvePublishDistTag.mjs";

/**
 * Publishes the current package.json version when missing from the registry.
 *
 * @returns {void}
 */
function main() {
  const { name, version, spec } = readPackageIdentity();
  boxBanner(`▶️  npm:publish:worker — ${name}@${version}`);
  logInfo(`Local package: ${spec}`);
  const manifest = JSON.parse(fs.readFileSync(path.join(repoRoot, "package.json"), "utf8"));
  if (manifest.private === true) {
    logSkip(`${name} is "private": true (a template); skipping npm publish.`);
    boxDone("npm:publish:worker");
    process.exitCode = 0;
    return;
  }

  if (packageSpecExistsOnRegistry(spec)) {
    logSkip(`${spec} is already on npm; skipping publish.`);
    process.exitCode = 0;
    return;
  }

  const published = listPublishedVersions(name);
  const resolved = resolvePublishDistTag(version, published);
  logInfo(`Dist-tag: ${resolved.tag} (${resolved.reason})`);

  const privateRepo = process.env.REPO_PRIVATE === "true";
  if (privateRepo) logSkip("Private repository: npm refuses provenance, so publishing without it.");
  const provenance = process.env.GITHUB_ACTIONS && !privateRepo ? " --provenance" : "";
  const tagFlag = ` --tag ${resolved.tag}`;
  logGo(`Publishing ${spec}${provenance ? " with provenance" : ""} as ${resolved.tag}…`);
  run(`npm publish --access public${provenance}${tagFlag}`);
  logOk(`Published ${spec} (dist-tag ${resolved.tag}).`);
  boxDone("npm:publish:worker");
  process.exitCode = 0;
}

try {
  main();
} catch (error) {
  logError(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
}
