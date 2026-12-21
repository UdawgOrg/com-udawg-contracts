/** ==============================================================
 * 🧪 contracts:static:check unit tests (`CONTRACTS-02`)
 * ---------------------------------------------------------------
 * Verifies Slither JSON summary/allowlist behavior, ensures any new
 * High-severity finding fails the gate, and pins `README.md`
 * `#audit-status` + `docs/static-analysis.md` documentation.
 *
 * HOW TO RUN:
 *   npm run vitest:run
 *
 * ---------------------------------------------------------------
 * Copyright 2026 Astitv Singh <https://github.com/astitvsingh>.
 * Author: Astitv Singh <https://github.com/astitvsingh>
 * SPDX-License-Identifier: Apache-2.0
 * ============================================================== */

import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  DEFAULT_SLITHER_IMAGE,
  HIGH_ALLOWLIST,
  summarizeSlitherJson,
  unacceptedHighFindings,
} from "../../.devenv/tools/contracts/static-check.mjs";
import { pickRepoDigest } from "../../.devenv/tools/contracts/static-digest.mjs";

describe("contracts:static:check analyzer and disclosures", () => {
  it("counts Slither detector severities and marks failed runs", () => {
    const okSummary = summarizeSlitherJson({
      success: true,
      results: {
        detectors: [
          {
            check: "reentrancy-balance",
            impact: "High",
            confidence: "Medium",
            description: "Reentrancy in TRC20Stakeable._stake(uint256)",
          },
          {
            check: "timestamp",
            impact: "Low",
            confidence: "Medium",
            description: "TRC20Stakeable.claimUnstake(uint256) uses timestamp",
          },
        ],
      },
    });
    expect(okSummary.ok).toBe(true);
    expect(okSummary.counts.High).toBe(1);
    expect(okSummary.counts.Low).toBe(1);

    const failedSummary = summarizeSlitherJson({ success: false, results: { detectors: [] } });
    expect(failedSummary.ok).toBe(false);
  });

  it("allows only scoped false positives and still rejects new High findings", () => {
    const allowlisted = [
      {
        check: "reentrancy-balance",
        impact: "High",
        description: "Reentrancy in TRC20Stakeable._stake(uint256)",
      },
      {
        check: "uninitialized-state",
        impact: "High",
        description: "TronStakeV2.frozen is never initialized.",
      },
    ];
    expect(unacceptedHighFindings(allowlisted)).toEqual([]);

    const unaccepted = [
      {
        check: "reentrancy-balance",
        impact: "High",
        description: "Reentrancy in TronStakeV2.sell(uint256,uint256)",
      },
      {
        check: "arbitrary-send-eth",
        impact: "High",
        description: "TronStakeV2.buy(uint256) sends trx to arbitrary destination",
      },
    ];
    expect(unacceptedHighFindings(unaccepted)).toHaveLength(2);
  });

  it("documents every allowlisted High check in docs/static-analysis.md", () => {
    const doc = fs.readFileSync(path.resolve("docs/static-analysis.md"), "utf8");
    for (const entry of HIGH_ALLOWLIST) {
      expect(doc).toContain(entry.check);
    }
  });

  it("publishes an Audit status section with #audit-status anchor in README.md", () => {
    const readme = fs.readFileSync(path.resolve("README.md"), "utf8");
    expect(readme).toMatch(/^## Audit status$/m);
    expect(readme).toContain("(#audit-status)");
    expect(readme).toContain("not externally audited yet");
  });

  it("pins the default Slither image to a sha256 digest, never a moving tag", () => {
    expect(DEFAULT_SLITHER_IMAGE).toMatch(
      /^trailofbits\/eth-security-toolbox@sha256:[0-9a-f]{64}$/,
    );
    const doc = fs.readFileSync(path.resolve("docs/static-analysis.md"), "utf8");
    expect(doc).toContain("contracts:static:digest");
    expect(doc).not.toContain("eth-security-toolbox:latest");
  });

  it("picks the matching sha256 repo digest for a pulled tag", () => {
    const sha = "a".repeat(64);
    const tag = "trailofbits/eth-security-toolbox:latest";
    expect(pickRepoDigest([`trailofbits/eth-security-toolbox@sha256:${sha}`], tag)).toBe(
      `trailofbits/eth-security-toolbox@sha256:${sha}`,
    );
    expect(pickRepoDigest([`docker.io/trailofbits/eth-security-toolbox@sha256:${sha}`], tag)).toBe(
      `trailofbits/eth-security-toolbox@sha256:${sha}`,
    );
    expect(pickRepoDigest([`other/image@sha256:${sha}`], tag)).toBeNull();
    expect(pickRepoDigest(["trailofbits/eth-security-toolbox@sha256:short"], tag)).toBeNull();
    expect(pickRepoDigest([], tag)).toBeNull();
  });
});
