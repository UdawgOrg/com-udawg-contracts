/** ==============================================================
 * ✍️ Unsigned transaction builders
 * ---------------------------------------------------------------
 * Each builder returns an unsigned TriggerSmartContract
 * transaction for TronLink or the multisig to sign. The package
 * holds no key and signs nothing. Every amount is a bigint and is
 * passed to TronWeb as a decimal string; TRX attached to a call
 * goes through toCallValue, which refuses unsafe numbers.
 *
 * ---------------------------------------------------------------
 * Copyright 2026 Astitv Singh <https://github.com/astitvsingh>.
 * Author: Astitv Singh <https://github.com/astitvsingh>
 * SPDX-License-Identifier: Apache-2.0
 * ============================================================== */

import { addressOf } from "./addresses.js";
import { ContractCallError } from "./base/contract-call-error.js";
import type { ContractName } from "./types/contract-name.js";
import type { Network } from "./types/network.js";
import type { TronParameter } from "./types/tron-parameter.js";
import type { TronWebLike } from "./types/tron-web-like.js";
import { toCallValue, toUint256 } from "./units.js";

const uint = (value: bigint): TronParameter => ({ type: "uint256", value: toUint256(value) });
const address = (value: string): TronParameter => ({ type: "address", value });

const UINT8_MAX = 255;

const build = async (
  tronWeb: TronWebLike,
  network: Network,
  contract: ContractName,
  method: string,
  from: string,
  parameter: TronParameter[],
  callValueSun = 0n,
): Promise<unknown> => {
  const options = callValueSun > 0n ? { callValue: toCallValue(callValueSun) } : {};
  const answer = await tronWeb.transactionBuilder.triggerSmartContract(
    addressOf(network, contract),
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

// ---------------------------------------------------------------- TronStakeV2

/** TronStakeV2.buy(minOut) paying `trxSun`. */
export const buildBuy = (
  tronWeb: TronWebLike,
  network: Network,
  from: string,
  trxSun: bigint,
  minOut: bigint,
) => build(tronWeb, network, "TronStakeV2", "buy(uint256)", from, [uint(minOut)], trxSun);

/** TronStakeV2.sell(amount, minTrxOut). */
export const buildSell = (
  tronWeb: TronWebLike,
  network: Network,
  from: string,
  amount: bigint,
  minTrxOut: bigint,
) =>
  build(tronWeb, network, "TronStakeV2", "sell(uint256,uint256)", from, [
    uint(amount),
    uint(minTrxOut),
  ]);

/** TronStakeV2.rent(receiver, amountSun, days) paying exactly `costSun` (read rentCost first). */
export const buildRent = (
  tronWeb: TronWebLike,
  network: Network,
  from: string,
  receiver: string,
  amountSun: bigint,
  days: bigint,
  costSun: bigint,
) =>
  build(
    tronWeb,
    network,
    "TronStakeV2",
    "rent(address,uint256,uint256)",
    from,
    [address(receiver), uint(amountSun), uint(days)],
    costSun,
  );

/** TronStakeV2.endRental(id), callable by anyone after the rental ends. */
export const buildEndRental = (tronWeb: TronWebLike, network: Network, from: string, id: bigint) =>
  build(tronWeb, network, "TronStakeV2", "endRental(uint256)", from, [uint(id)]);

/** TronStakeV2.batch(), callable by anyone once per 12 hours for the bounty. */
export const buildBatch = (tronWeb: TronWebLike, network: Network, from: string) =>
  build(tronWeb, network, "TronStakeV2", "batch()", from, []);

// ---------------------------------------------------------------- UdawgV2

/** UdawgV2.approve(spender, amount), for example the locker before stake. */
export const buildApprove = (
  tronWeb: TronWebLike,
  network: Network,
  from: string,
  spender: string,
  amount: bigint,
) =>
  build(tronWeb, network, "UdawgV2", "approve(address,uint256)", from, [
    address(spender),
    uint(amount),
  ]);

/** UdawgV2.transfer(to, amount). The 0.1 percent tax is withheld from `amount`. */
export const buildTransfer = (
  tronWeb: TronWebLike,
  network: Network,
  from: string,
  to: string,
  amount: bigint,
) =>
  build(tronWeb, network, "UdawgV2", "transfer(address,uint256)", from, [
    address(to),
    uint(amount),
  ]);

/** UdawgV2.claim(): pays the caller's holder reward. */
export const buildClaimTokenReward = (tronWeb: TronWebLike, network: Network, from: string) =>
  build(tronWeb, network, "UdawgV2", "claim()", from, []);

/** UdawgV2.burn(amount): burns the caller's own tokens, which lifts the price. */
export const buildBurn = (tronWeb: TronWebLike, network: Network, from: string, amount: bigint) =>
  build(tronWeb, network, "UdawgV2", "burn(uint256)", from, [uint(amount)]);

// ---------------------------------------------------------------- TRC20Stakeable

/** TRC20Stakeable.stake(amount). Needs an allowance first (buildApprove). */
export const buildStake = (tronWeb: TronWebLike, network: Network, from: string, amount: bigint) =>
  build(tronWeb, network, "TRC20Stakeable", "stake(uint256)", from, [uint(amount)]);

/** TRC20Stakeable.stakeWithPermit: one transaction with a TIP-2612 signature instead of approve. */
export const buildStakeWithPermit = (
  tronWeb: TronWebLike,
  network: Network,
  from: string,
  amount: bigint,
  deadline: bigint,
  signature: { v: number; r: string; s: string },
) => {
  if (!Number.isInteger(signature.v) || signature.v < 0 || signature.v > UINT8_MAX) {
    throw new RangeError(`v ${String(signature.v)} is not a uint8`);
  }
  return build(
    tronWeb,
    network,
    "TRC20Stakeable",
    "stakeWithPermit(uint256,uint256,uint8,bytes32,bytes32)",
    from,
    [
      uint(amount),
      uint(deadline),
      { type: "uint8", value: String(signature.v) },
      { type: "bytes32", value: signature.r },
      { type: "bytes32", value: signature.s },
    ],
  );
};

/** TRC20Stakeable.requestUnstake(amount): stops earning now, claimable after 15 days. */
export const buildRequestUnstake = (
  tronWeb: TronWebLike,
  network: Network,
  from: string,
  amount: bigint,
) => build(tronWeb, network, "TRC20Stakeable", "requestUnstake(uint256)", from, [uint(amount)]);

/** TRC20Stakeable.claimUnstake(index): principal and rewards together. */
export const buildClaimUnstake = (
  tronWeb: TronWebLike,
  network: Network,
  from: string,
  index: bigint,
) => build(tronWeb, network, "TRC20Stakeable", "claimUnstake(uint256)", from, [uint(index)]);

/** TRC20Stakeable.claimRewards(). */
export const buildClaimRewards = (tronWeb: TronWebLike, network: Network, from: string) =>
  build(tronWeb, network, "TRC20Stakeable", "claimRewards()", from, []);

/** TRC20Stakeable.harvest(): anyone may pull the locker's own holder reward in. */
export const buildHarvest = (tronWeb: TronWebLike, network: Network, from: string) =>
  build(tronWeb, network, "TRC20Stakeable", "harvest()", from, []);
