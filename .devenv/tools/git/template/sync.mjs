#!/usr/bin/env node

/** ==============================================================
 * 🧬 Sync from the template
 * ---------------------------------------------------------------
 * Fetches one branch of the GitHub template this repo was made
 * from and lays its tree over the working tree: changed and new
 * files are written, and files the template no longer has are
 * removed. Nothing is committed. `--keep <path>` (repeatable)
 * leaves a path as it is here. Review `git diff` and commit on a
 * feature branch. A generated repo shares no history with its
 * template, so this copies trees and never merges.
 *
 * HOW TO RUN:
 *   npm run git:template:sync -- --from UdawgOrg/com-udawg-tpl-contracts --ref develop
 *   npm run git:template:sync -- --from UdawgOrg/com-udawg-tpl-contracts --ref develop --keep package.json
 *   npm run git:template:sync -- --from UdawgOrg/com-udawg-tpl-contracts --ref develop --dry-run
 *
 * ---------------------------------------------------------------
 * Copyright 2026 Astitv Singh <https://github.com/astitvsingh>.
 * SPDX-License-Identifier: Apache-2.0
 * ============================================================== */

/**
 * Lays a template branch's tree over this repository.
 *
 * @module git-template-sync
 */

import {
  boxBanner,
  boxDone,
  forwardedArgs,
  logError,
  logGo,
  logInfo,
  logOk,
  logSkip,
  run,
} from "../../../lib/tool-lib.mjs";

const args = forwardedArgs();
const many = (name) => args.flatMap((a, i) => (a === name && args[i + 1] ? [args[i + 1]] : []));
const from = many("--from").at(-1);
const ref = many("--ref").at(-1) ?? "develop";
const keep = many("--keep");
const dryRun = args.includes("--dry-run");

boxBanner("🧬 template sync");
if (!from || !/^[\w.-]+\/[\w.-]+$/.test(from) || !/^[\w./-]+$/.test(ref)) {
  logError(
    "Usage: npm run git:template:sync -- --from <owner/repo> [--ref <branch>] [--keep <path>]... [--dry-run]",
  );
  process.exit(1);
}
if (run("git status --porcelain", { inherit: false })) {
  logError("The working tree has changes. Commit or stash them first.");
  process.exit(1);
}

logGo(`Fetching ${from} ${ref}`);
run(`git fetch --no-tags --quiet git@github.com:${from}.git ${ref}`, { inherit: true });
const sha = run("git rev-parse FETCH_HEAD", { inherit: false });
logOk(`Template ${ref} is ${sha.slice(0, 7)}`);

const kept = (file) => keep.some((k) => file === k || file.startsWith(`${k.replace(/\/$/, "")}/`));
const lines = run("git diff --name-status --no-renames HEAD FETCH_HEAD", { inherit: false })
  .split(/\r?\n/)
  .filter(Boolean)
  .map((line) => {
    const [status, file] = line.split("\t");
    return { status, file };
  });

const write = lines.filter((l) => l.status !== "D" && !kept(l.file)).map((l) => l.file);
const remove = lines.filter((l) => l.status === "D" && !kept(l.file)).map((l) => l.file);
for (const l of lines.filter((x) => kept(x.file))) logSkip(`Keeping ${l.file}`);
for (const file of write) logInfo(`write  ${file}`);
for (const file of remove) logInfo(`remove ${file}`);
if (!write.length && !remove.length) {
  logSkip("Already matches the template.");
  boxDone("template sync");
  process.exit(0);
}
if (dryRun) {
  boxDone("template sync (dry run)");
  process.exit(0);
}

const quote = (file) => `"${file.replace(/"/g, '\\"')}"`;
for (let i = 0; i < write.length; i += 50) {
  run(
    `git checkout FETCH_HEAD -- ${write
      .slice(i, i + 50)
      .map(quote)
      .join(" ")}`,
    {
      inherit: true,
    },
  );
}
for (let i = 0; i < remove.length; i += 50) {
  run(
    `git rm --quiet -- ${remove
      .slice(i, i + 50)
      .map(quote)
      .join(" ")}`,
    { inherit: true },
  );
}
logOk(
  `Wrote ${write.length} and removed ${remove.length} file(s) from ${from}@${sha.slice(0, 7)}.`,
);
logInfo("Review with git diff --cached, then commit.");
boxDone("template sync");
