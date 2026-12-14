/** ==============================================================
 * 📦 @udawgorg/contracts
 * ---------------------------------------------------------------
 * Typed ABIs, the per-network address book, bigint reads and
 * unsigned transaction builders for UdawgV2, TronStakeV2 and
 * TRC20Stakeable. Holds no key and signs nothing. Runs in Node
 * and the browser with TronWeb 6 as a peer dependency.
 *
 * HOW TO RUN:
 *   import { readReserve, buildBuy } from "@udawgorg/contracts";
 *
 * ---------------------------------------------------------------
 * Copyright 2026 Astitv Singh <https://github.com/astitvsingh>.
 * Author: Astitv Singh <https://github.com/astitvsingh>
 * SPDX-License-Identifier: Apache-2.0
 * ============================================================== */

/**
 * Public entry of @udawgorg/contracts.
 *
 * @packageDocumentation
 */
export * from "./abi/index.js";
export { addressBook, addressOf } from "./addresses.js";
export { ContractCallError, NotDeployedError, SponsorshipConfigError } from "./base/index.js";
export * from "./builders.js";
export * from "./energy/index.js";
export * from "./reads.js";
export type * from "./types/index.js";
export * from "./udawg-v1/index.js";
export {
  BPS,
  PRICE_UNIT,
  SUN_PER_TRX,
  UDAWG_BASE_PER_UDAWG,
  toCallValue,
  toUint256,
} from "./units.js";
