/** ==============================================================
 * 🧪 contracts:verify:check unit tests
 * ---------------------------------------------------------------
 * Hermetic tests for the Tronscan URL and response parsing used by
 * `contracts:verify:check`. No network.
 *
 * HOW TO RUN:
 *   npm run vitest:run
 *
 * ---------------------------------------------------------------
 * Copyright 2026 Astitv Singh <https://github.com/astitvsingh>.
 * Author: Astitv Singh <https://github.com/astitvsingh>
 * SPDX-License-Identifier: Apache-2.0
 * ============================================================== */

import { describe, expect, it } from "vitest";
import { parseTronscanContract, tronscanUrl } from "../../.devenv/tools/contracts/verify-check.mjs";

const V1 = "TFLBD1LgA9aqeJqiiUnHAd9q3CUpqvop3k";

describe("tronscanUrl", () => {
  it("picks the mainnet and shasta APIs", () => {
    expect(tronscanUrl("mainnet", V1)).toBe(
      `https://apilist.tronscanapi.com/api/contract?contract=${V1}`,
    );
    expect(tronscanUrl("shasta", V1)).toBe(
      `https://shastapi.tronscan.org/api/contract?contract=${V1}`,
    );
  });

  it("refuses an unknown network", () => {
    expect(() => tronscanUrl("tre", V1)).toThrow(/no Tronscan API/);
  });
});

describe("parseTronscanContract", () => {
  it("treats verify_status 2 as verified", () => {
    const body = { data: [{ address: V1, verify_status: 2, name: "UpDawg" }] };
    expect(parseTronscanContract(V1, body)).toEqual({
      address: V1,
      found: true,
      verified: true,
      verifyStatus: 2,
      tronscanName: "UpDawg",
    });
  });

  it("reports an unverified contract", () => {
    const result = parseTronscanContract(V1, {
      data: [{ address: V1, verify_status: 0, name: "" }],
    });
    expect(result.verified).toBe(false);
    expect(result.verifyStatus).toBe(0);
    expect(result.tronscanName).toBeNull();
  });

  it("reports a missing row or a malformed body as not found", () => {
    expect(parseTronscanContract(V1, { data: [] }).found).toBe(false);
    expect(parseTronscanContract(V1, null)).toMatchObject({ found: false, verified: false });
    expect(
      parseTronscanContract(V1, { data: [{ address: "Tother", verify_status: 2 }] }).verified,
    ).toBe(false);
  });
});
