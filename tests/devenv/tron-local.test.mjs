/** ==============================================================
 * 🧪 Local TRON node helper tests
 * ---------------------------------------------------------------
 * Pins the TRX parser (bigint sun, at most 6 decimals), the
 * loopback-only host check and the TronWeb number guard used by
 * `tron:local:fund` and `tron:local:udawg-v1`.
 *
 * HOW TO RUN:
 *   npm run vitest:run
 *
 * ---------------------------------------------------------------
 * Copyright 2026 Astitv Singh <https://github.com/astitvsingh>.
 * SPDX-License-Identifier: Apache-2.0
 * ============================================================== */

import { describe, expect, it } from "vitest";
import {
  LOCAL_FULL_HOST,
  localFullHost,
  parseTrxToSun,
  sunForTronWeb,
} from "../../.devenv/tools/tron/local/lib.mjs";

describe("local TRON helpers", () => {
  it("parses TRX into bigint sun", () => {
    expect(parseTrxToSun("1")).toBe(1_000_000n);
    expect(parseTrxToSun("0.5")).toBe(500_000n);
    expect(parseTrxToSun("12.000001")).toBe(12_000_001n);
    expect(() => parseTrxToSun("1.0000001")).toThrow(/6 decimals/);
    expect(() => parseTrxToSun("0")).toThrow(/above 0/);
    expect(() => parseTrxToSun("-1")).toThrow();
  });

  it("allows only the local machine", () => {
    expect(localFullHost(undefined)).toBe(LOCAL_FULL_HOST);
    expect(localFullHost("http://localhost:8090/")).toBe("http://localhost:8090");
    expect(() => localFullHost("https://api.trongrid.io")).toThrow(/local TRE node only/);
    expect(() => localFullHost("https://api.shasta.trongrid.io")).toThrow(/local TRE node only/);
  });

  it("refuses sun that TronWeb cannot send exactly", () => {
    expect(sunForTronWeb(25_000_000n)).toBe(25_000_000);
    expect(() => sunForTronWeb(2n ** 60n)).toThrow(/exactly/);
  });
});
