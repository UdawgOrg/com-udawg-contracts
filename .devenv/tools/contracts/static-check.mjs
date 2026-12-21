#!/usr/bin/env node

/** ==============================================================
 * 🛡️ Static analysis check (`contracts:static:check`)
 * ---------------------------------------------------------------
 * Runs Slither in Docker (`SLITHER_IMAGE`, defaulting to the
 * digest-pinned `DEFAULT_SLITHER_IMAGE`; bump it with
 * `npm run contracts:static:digest`) against Hardhat's
 * compiled `artifacts/` build-info (`--compile-force-framework
 * hardhat --hardhat-ignore-compile`, excluding `node_modules/`,
 * `mocks/`, and legacy immutable `udawg-v1/`). Optionally runs
 * Aderyn when `aderyn` is installed locally or `ADERYN_IMAGE` is
 * set (upstream `Cyfrin/aderyn` is retired and archived).
 *
 * Fails on analysis errors or any `High`-impact finding not
 * explicitly listed in `HIGH_ALLOWLIST` and documented with
 * justification in `docs/static-analysis.md`.
 *
 * HOW TO RUN:
 *   npm run contracts:static:check
 *
 * ---------------------------------------------------------------
 * Copyright 2026 Astitv Singh <https://github.com/astitvsingh>.
 * Author: Astitv Singh <https://github.com/astitvsingh>
 * SPDX-License-Identifier: Apache-2.0
 * ============================================================== */

/**
 * npm script `contracts:static:check`.
 *
 * @module contracts-static-check
 */

// `spawnSync` stays only for `docker run` and `aderyn`: they need the exit code
// and an argument array, so a repo path with spaces is passed without shell quoting.
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  boxBanner,
  boxDone,
  logError,
  logInfo,
  logOk,
  logSkip,
  repoRoot,
  run,
} from "../../lib/tool-lib.mjs";

/**
 * Default Docker image providing Slither, pinned to a digest so the same
 * commit always runs the same detectors. `SLITHER_IMAGE` overrides it.
 * Bump it with `npm run contracts:static:digest` (see `docs/static-analysis.md`).
 */
export const DEFAULT_SLITHER_IMAGE =
  "trailofbits/eth-security-toolbox@sha256:ba14bb9cd7c820e661467092cc06578bfa630d41ab545774afc1db417868f378";

/** Optional Aderyn Docker image (empty by default; upstream repo is retired). */
export const DEFAULT_ADERYN_IMAGE = "";

/**
 * Reviewed `High`-severity false positives accepted with written justification
 * in `docs/static-analysis.md`. Match strings target a single contract member
 * so any new finding in another function or variable still fails the gate.
 *
 * @type {Array<{ check: string, match: string, reason: string }>}
 */
export const HIGH_ALLOWLIST = [
  {
    check: "reentrancy-balance",
    match: "TRC20Stakeable._stake(uint256)",
    reason:
      "Both external entrypoints (stake, stakeWithPermit) carry ReentrancyGuard.nonReentrant; balanceOf delta measures fee-on-transfer token receipts.",
  },
  {
    check: "uninitialized-state",
    match: "TronStakeV2.frozen",
    reason:
      "Zero-initialized at deploy and mutated in batch(), where TRON Stake 2.0 builtins (freezebalancev2/withdrawexpireunfreeze) prevent SlithIR lowering.",
  },
  {
    check: "uninitialized-state",
    match: "TronStakeV2.unfreezing",
    reason:
      "Zero-initialized at deploy and mutated in batch() and _retire(), where TRON Stake 2.0 builtins prevent SlithIR lowering.",
  },
  {
    check: "uninitialized-state",
    match: "TronStakeV2.slotHead",
    reason:
      "Zero-initialized at deploy and advanced in _retire() from batch(), where TRON Stake 2.0 builtins prevent SlithIR lowering.",
  },
  {
    check: "uninitialized-state",
    match: "TronStakeV2.slotTail",
    reason:
      "Zero-initialized at deploy and incremented in batch(), where TRON Stake 2.0 builtins prevent SlithIR lowering.",
  },
];

/**
 * Summarizes Slither JSON output into severity counts and detector records.
 *
 * @param {{ success?: boolean, results?: { detectors?: Array<{ check?: string, impact?: string, confidence?: string, description?: string }> } }} report - Parsed Slither JSON report.
 * @returns {{ ok: boolean, counts: Record<string, number>, findings: Array<{ check: string, impact: string, confidence: string, description: string }> }} Summary.
 */
export function summarizeSlitherJson(report) {
  const detectors = Array.isArray(report?.results?.detectors) ? report.results.detectors : [];
  /** @type {Record<string, number>} */
  const counts = { High: 0, Medium: 0, Low: 0, Informational: 0, Optimization: 0 };
  const findings = detectors.map((d) => {
    const impact = typeof d?.impact === "string" ? d.impact : "Unknown";
    counts[impact] = (counts[impact] ?? 0) + 1;
    return {
      check: typeof d?.check === "string" ? d.check : "unknown",
      impact,
      confidence: typeof d?.confidence === "string" ? d.confidence : "Unknown",
      description: typeof d?.description === "string" ? d.description.trim() : "",
    };
  });
  return {
    ok: report?.success === true,
    counts,
    findings,
  };
}

/**
 * Filters out `High`-impact findings explicitly covered by an allowlist entry.
 *
 * @param {Array<{ check: string, impact: string, description: string }>} findings - Parsed findings.
 * @param {Array<{ check: string, match: string, reason: string }>} [allowlist] - Accepted entries.
 * @returns {Array<{ check: string, impact: string, description: string }>} Unaccepted high findings.
 */
export function unacceptedHighFindings(findings, allowlist = HIGH_ALLOWLIST) {
  return findings.filter((finding) => {
    if (finding.impact !== "High") return false;
    return !allowlist.some(
      (entry) => entry.check === finding.check && finding.description.includes(entry.match),
    );
  });
}

/**
 * Checks whether a command runs cleanly, through `tool-lib.mjs` `run()`.
 *
 * @param {string} command - Full command line with no user input.
 * @returns {boolean} True when the command exits 0.
 */
function succeeds(command) {
  try {
    run(command, { inherit: false });
    return true;
  } catch {
    return false;
  }
}

/**
 * Ensures the `artifacts/static-analysis/` directory exists and removes stale reports.
 *
 * @param {string} rootDir - Repository root.
 * @param {string} reportFile - Output filename.
 * @returns {string} Absolute path to the JSON report file.
 */
function prepareReportPath(rootDir, reportFile) {
  const outDir = path.join(rootDir, "artifacts", "static-analysis");
  fs.mkdirSync(outDir, { recursive: true });
  const outPath = path.join(outDir, reportFile);
  if (fs.existsSync(outPath)) fs.rmSync(outPath);
  return outPath;
}

/**
 * Finds Hardhat build-info covering `contracts/udawg-v2/` so Slither can
 * read `tron-solc 0.8.26` ASTs without invoking an EVM-only compiler.
 *
 * @param {string} rootDir - Repository root.
 * @returns {string | null} Relative path to build-info JSON, or null.
 */
function findV2BuildInfo(rootDir) {
  const dir = path.join(rootDir, "artifacts", "build-info");
  if (!fs.existsSync(dir)) return null;
  for (const file of fs.readdirSync(dir)) {
    if (!file.endsWith(".json")) continue;
    const data = JSON.parse(fs.readFileSync(path.join(dir, file), "utf8"));
    const sources = Object.keys(data?.output?.sources ?? {});
    if (sources.some((s) => s.startsWith("contracts/udawg-v2/"))) {
      return `artifacts/build-info/${file}`;
    }
  }
  return null;
}

/**
 * Runs Slither against `contracts/` build-info (excluding `mocks/`,
 * `node_modules/`, and immutable legacy `udawg-v1/`).
 *
 * @param {string} rootDir - Repository root.
 * @returns {number} Exit code (0 when clean, non-zero on unaccepted High findings or error).
 */
function runSlither(rootDir) {
  const image = process.env.SLITHER_IMAGE || DEFAULT_SLITHER_IMAGE;
  const reportName = "slither-hardhat.json";
  const reportPath = prepareReportPath(rootDir, reportName);

  const buildInfoRel = findV2BuildInfo(rootDir);
  if (!buildInfoRel) {
    logError("No udawg-v2 Hardhat build-info found; run npm run hardhat:compile first.");
    return 1;
  }
  logInfo(`Using Hardhat build-info: ${buildInfoRel}`);
  logInfo(`Slither image: ${image}`);

  const slitherCmd = [
    "slither",
    ".",
    "--compile-force-framework",
    "hardhat",
    "--hardhat-ignore-compile",
    "--hardhat-artifacts-directory",
    "artifacts",
    "--filter-paths",
    "'node_modules|mocks|udawg-v1'",
    "--json",
    `artifacts/static-analysis/${reportName}`,
    "||",
    "true",
  ].join(" ");

  const res = spawnSync(
    "docker",
    ["run", "--rm", "-v", `${rootDir}:/share`, "-w", "/share", image, "sh", "-lc", slitherCmd],
    { stdio: "inherit" },
  );
  if (res.status !== 0) {
    logError(`Slither container exited with status ${res.status ?? "unknown"}`);
    return res.status ?? 1;
  }
  if (!fs.existsSync(reportPath)) {
    logError(`Expected Slither JSON output missing: ${reportName}`);
    return 1;
  }

  const report = JSON.parse(fs.readFileSync(reportPath, "utf8"));
  const summary = summarizeSlitherJson(report);
  logInfo(
    `${reportName}: ok=${String(summary.ok)} High=${summary.counts.High ?? 0} Medium=${summary.counts.Medium ?? 0} Low=${summary.counts.Low ?? 0} Info=${summary.counts.Informational ?? 0} Opt=${summary.counts.Optimization ?? 0}`,
  );
  for (const f of summary.findings) {
    logInfo(`  [${f.impact}/${f.confidence}] ${f.check}: ${f.description.split("\n")[0]}`);
  }
  if (!summary.ok) {
    logError(`Slither reported an incomplete run in ${reportName}`);
    return 1;
  }

  const high = unacceptedHighFindings(summary.findings);
  if (high.length > 0) {
    for (const f of high) {
      logError(`Unaccepted High finding in ${reportName}: ${f.check} — ${f.description}`);
    }
    return 1;
  }
  return 0;
}

/**
 * Runs Aderyn when available locally or via `ADERYN_IMAGE`.
 *
 * @param {string} rootDir - Repository root.
 * @returns {number} Exit code.
 */
function runAderyn(rootDir) {
  const image = process.env.ADERYN_IMAGE || DEFAULT_ADERYN_IMAGE;
  if (image) {
    logInfo(`Aderyn image: ${image}`);
    const res = spawnSync(
      "docker",
      [
        "run",
        "--rm",
        "-v",
        `${rootDir}:/share`,
        "-w",
        "/share",
        image,
        ".",
        "--src",
        "contracts/udawg-v2",
        "--path-excludes",
        "mocks",
        "--highs-only",
      ],
      { stdio: "inherit" },
    );
    return res.status ?? 1;
  }
  if (succeeds("aderyn --version")) {
    const res = spawnSync(
      "aderyn",
      [".", "--src", "contracts/udawg-v2", "--path-excludes", "mocks", "--highs-only"],
      { cwd: rootDir, stdio: "inherit" },
    );
    return res.status ?? 1;
  }
  logSkip(
    "Aderyn skipped: Cyfrin/aderyn is retired and archived upstream. Set ADERYN_IMAGE or install aderyn locally to enable it.",
  );
  return 0;
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  boxBanner("🛡️  contracts:static:check");
  if (!succeeds("docker info")) {
    logError("Docker is not reachable: start Docker Desktop to run Slither.");
    process.exit(1);
  }
  const slitherCode = runSlither(repoRoot);
  const aderynCode = runAderyn(repoRoot);
  if (slitherCode !== 0 || aderynCode !== 0) {
    logError("contracts:static:check failed.");
    process.exit(1);
  }
  logOk("contracts:static:check passed.");
  boxDone("contracts:static:check");
}
