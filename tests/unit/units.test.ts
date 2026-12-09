/** ==============================================================
 * 🧪 Units
 * ---------------------------------------------------------------
 * toCallValue refuses amounts TronWeb cannot hold, and toUint256
 * refuses negatives and overflow.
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
import {
  PRICE_UNIT,
  SUN_PER_TRX,
  UDAWG_BASE_PER_UDAWG,
  toCallValue,
  toUint256,
} from "../../src/index.js";

describe("units", () => {
  it("keeps sun and UDAWG base units as separate bigint constants", () => {
    expect(SUN_PER_TRX).toBe(1_000_000n);
    expect(UDAWG_BASE_PER_UDAWG).toBe(1_000_000n);
    expect(PRICE_UNIT).toBe(10n ** 18n);
  });

  it("passes safe call values and refuses unsafe ones instead of rounding", () => {
    expect(toCallValue(0n)).toBe(0);
    expect(toCallValue(BigInt(Number.MAX_SAFE_INTEGER))).toBe(Number.MAX_SAFE_INTEGER);
    expect(() => toCallValue(BigInt(Number.MAX_SAFE_INTEGER) + 1n)).toThrow(RangeError);
    expect(() => toCallValue(-1n)).toThrow(RangeError);
  });

  it("encodes a uint256 as a decimal string, even above 2^53", () => {
    expect(toUint256(240_000_000_000_000_000_000_000_000n)).toBe("240000000000000000000000000");
    expect(() => toUint256(-1n)).toThrow(RangeError);
    expect(() => toUint256(1n << 256n)).toThrow(RangeError);
  });
});
