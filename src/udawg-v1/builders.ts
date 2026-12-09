/** ==============================================================
 * 🛠️ UDAWG v1 builders
 * ---------------------------------------------------------------
 * Unsigned transactions for every write of the live v1 token.
 * The caller signs and broadcasts; nothing here holds a key.
 * TRX is attached only to buy(), through toCallValue.
 *
 * HOW TO USE:
 *   const tx = await buildUdawgV1Buy(tronWeb, "mainnet", from, 108_000_000n);
 *
 * ---------------------------------------------------------------
 * Copyright 2026 Astitv Singh <https://github.com/astitvsingh>.
 * Author: Astitv Singh <https://github.com/astitvsingh>
 * SPDX-License-Identifier: Apache-2.0
 * ============================================================== */

import { addressOf } from "../addresses.js";
import { ContractCallError } from "../base/contract-call-error.js";
import type { Network } from "../types/network.js";
import type { TronParameter } from "../types/tron-parameter.js";
import type { TronWebLike } from "../types/tron-web-like.js";
import { toCallValue, toUint256 } from "../units.js";

const uint = (value: bigint): TronParameter => ({ type: "uint256", value: toUint256(value) });
const address = (value: string): TronParameter => ({ type: "address", value });

const build = async (
  tronWeb: TronWebLike,
  network: Network,
  method: string,
  from: string,
  parameter: TronParameter[],
  callValueSun = 0n,
): Promise<unknown> => {
  const options = callValueSun > 0n ? { callValue: toCallValue(callValueSun) } : {};
  const answer = await tronWeb.transactionBuilder.triggerSmartContract(
    addressOf(network, "UdawgV1"),
    method,
    options,
    parameter,
    from,
  );
  if (answer.result.result !== true) {
    throw new ContractCallError(
      method,
      answer.result.message ?? "the node refused to build the transaction",
    );
  }
  return answer.transaction;
};

/** buy(): pays `trxSun` into the reserve. v1 has no minOut; quote first. */
export const buildUdawgV1Buy = (
  tronWeb: TronWebLike,
  network: Network,
  from: string,
  trxSun: bigint,
) => build(tronWeb, network, "buy()", from, [], trxSun);

/** sell(uint256): burns `amount` (less fees) for TRX. v1 has no minTrxOut. */
export const buildUdawgV1Sell = (
  tronWeb: TronWebLike,
  network: Network,
  from: string,
  amount: bigint,
) => build(tronWeb, network, "sell(uint256)", from, [uint(amount)]);

/** claimReward(): mints the caller's pending holder reward. */
export const buildUdawgV1ClaimReward = (tronWeb: TronWebLike, network: Network, from: string) =>
  build(tronWeb, network, "claimReward()", from, []);

/** donateReward(uint256): moves the caller's tokens into the holder pool. */
export const buildUdawgV1DonateReward = (
  tronWeb: TronWebLike,
  network: Network,
  from: string,
  amount: bigint,
) => build(tronWeb, network, "donateReward(uint256)", from, [uint(amount)]);

/** burn(uint256): burns the caller's tokens after claiming their reward. */
export const buildUdawgV1Burn = (
  tronWeb: TronWebLike,
  network: Network,
  from: string,
  amount: bigint,
) => build(tronWeb, network, "burn(uint256)", from, [uint(amount)]);

/** airDropClaim(): only before launch; mints UDAWG_V1_AIRDROP. */
export const buildUdawgV1AirDropClaim = (tronWeb: TronWebLike, network: Network, from: string) =>
  build(tronWeb, network, "airDropClaim()", from, []);

/** transfer(address,uint256): claims for both sides, then moves tokens. */
export const buildUdawgV1Transfer = (
  tronWeb: TronWebLike,
  network: Network,
  from: string,
  to: string,
  amount: bigint,
) => build(tronWeb, network, "transfer(address,uint256)", from, [address(to), uint(amount)]);

/** approve(address,uint256) on the v1 token. */
export const buildUdawgV1Approve = (
  tronWeb: TronWebLike,
  network: Network,
  from: string,
  spender: string,
  amount: bigint,
) => build(tronWeb, network, "approve(address,uint256)", from, [address(spender), uint(amount)]);
