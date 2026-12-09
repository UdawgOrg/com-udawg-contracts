/** ==============================================================
 * 🔤 TRON addresses
 * ---------------------------------------------------------------
 * Base58 (T...) is what the books and proposals store. The ethers
 * bridge works in 0x hex, so the live executor converts at the
 * edge and nowhere else.
 *
 * ---------------------------------------------------------------
 * Copyright 2026 Astitv Singh <https://github.com/astitvsingh>.
 * Author: Astitv Singh <https://github.com/astitvsingh>
 * SPDX-License-Identifier: Apache-2.0
 * ============================================================== */

import { getAddress } from "ethers";
import { TronWeb } from "tronweb";

const BASE58 = /^T[1-9A-HJ-NP-Za-km-z]{33}$/;

/** True for a checksummed base58 TRON address. */
export const isBase58 = (value: string): boolean => BASE58.test(value) && TronWeb.isAddress(value);

/** 0x hex (20 bytes) or 41 hex (21 bytes) to base58. */
export const toBase58 = (hex: string): string =>
  TronWeb.address.fromHex(hex.startsWith("0x") ? `41${hex.slice(2)}` : hex);

/** base58 to checksummed 0x hex (20 bytes), the form the ethers bridge takes. */
export const toHex = (base58: string): string =>
  getAddress(`0x${TronWeb.address.toHex(base58).slice(2)}`);
