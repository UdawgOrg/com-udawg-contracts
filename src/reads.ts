/** ==============================================================
 * 📖 Reads
 * ---------------------------------------------------------------
 * Constant calls that decode uint256 words straight to bigint. Nothing is cached, so a quote is never older than the block it was read in.
 *
 * ---------------------------------------------------------------
 * Copyright 2026 Astitv Singh <https://github.com/astitvsingh>.
 * Author: Astitv Singh <https://github.com/astitvsingh>
 * SPDX-License-Identifier: Apache-2.0
 * ============================================================== */

import { addressOf } from "./addresses.js";
import { ContractCallError } from "./base/contract-call-error.js";
import type { Network } from "./types/network.js";
import type { Quote } from "./types/quote.js";
import type { ReserveSnapshot } from "./types/reserve-snapshot.js";
import type { StakePosition } from "./types/stake-position.js";
import type { TronParameter } from "./types/tron-parameter.js";
import type { TronWebLike } from "./types/tron-web-like.js";
import { toUint256 } from "./units.js";

const WORD = 64;

/** Splits a constant_result hex string into `count` uint256 words. */
export const decodeWords = (method: string, hex: string, count: number): bigint[] => {
  const body = hex.startsWith("0x") ? hex.slice(2) : hex;
  if (!/^[0-9a-fA-F]*$/.test(body) || body.length < WORD * count) {
    throw new ContractCallError(method, `expected ${String(count)} words, got "${hex}"`);
  }
  return Array.from({ length: count }, (_, i) =>
    BigInt(`0x${body.slice(i * WORD, (i + 1) * WORD)}`),
  );
};

/** Calls a view and returns its uint256 outputs as bigint. */
export const callWords = async (
  tronWeb: TronWebLike,
  contract: string,
  method: string,
  parameter: TronParameter[],
  count: number,
): Promise<bigint[]> => {
  const answer = await tronWeb.transactionBuilder.triggerConstantContract(
    contract,
    method,
    {},
    parameter,
  );
  const hex = answer.constant_result?.[0];
  if (answer.result.result !== true || hex === undefined) {
    throw new ContractCallError(method, answer.result.message ?? "the node refused the call");
  }
  return decodeWords(method, hex, count);
};

const one = async (
  tronWeb: TronWebLike,
  contract: string,
  method: string,
  parameter: TronParameter[] = [],
): Promise<bigint> => {
  const [word] = await callWords(tronWeb, contract, method, parameter, 1);
  if (word === undefined) throw new ContractCallError(method, "empty result");
  return word;
};

const pair = async (
  tronWeb: TronWebLike,
  contract: string,
  method: string,
  parameter: TronParameter[],
): Promise<Quote> => {
  const [out, tax] = await callWords(tronWeb, contract, method, parameter, 2);
  if (out === undefined || tax === undefined) throw new ContractCallError(method, "short result");
  return { out, tax };
};

const address = (value: string): TronParameter => ({ type: "address", value });
const uint = (value: bigint): TronParameter => ({ type: "uint256", value: toUint256(value) });

/** TronStakeV2 Proof of Reserve views, in sun. */
export const readReserve = async (
  tronWeb: TronWebLike,
  network: Network,
): Promise<ReserveSnapshot> => {
  const stake = addressOf(network, "TronStakeV2");
  const [reserve, liquid, frozen, delegated, unfreezing, price, freezeTarget] = await Promise.all(
    [
      "reserve()",
      "liquid()",
      "frozen()",
      "delegated()",
      "unfreezing()",
      "price()",
      "freezeTarget()",
    ].map((method) => one(tronWeb, stake, method)),
  );
  if (
    reserve === undefined ||
    liquid === undefined ||
    frozen === undefined ||
    delegated === undefined ||
    unfreezing === undefined ||
    price === undefined ||
    freezeTarget === undefined
  ) {
    throw new ContractCallError("readReserve", "missing view");
  }
  return { reserve, liquid, frozen, delegated, unfreezing, price, freezeTarget };
};

/** UDAWG out and tax for a buy of `trxSun`, at the current reserve and supply. */
export const quoteBuy = (tronWeb: TronWebLike, network: Network, trxSun: bigint): Promise<Quote> =>
  pair(tronWeb, addressOf(network, "TronStakeV2"), "quoteBuy(uint256)", [uint(trxSun)]);

/** TRX out (sun) and tax for a sell of `amount` UDAWG base units. */
export const quoteSell = (tronWeb: TronWebLike, network: Network, amount: bigint): Promise<Quote> =>
  pair(tronWeb, addressOf(network, "TronStakeV2"), "quoteSell(uint256)", [uint(amount)]);

/** Staked balance, unclaimed rewards and unstake requests of one account, in UDAWG base units. */
export const readStake = async (
  tronWeb: TronWebLike,
  network: Network,
  account: string,
): Promise<StakePosition> => {
  const locker = addressOf(network, "TRC20Stakeable");
  const who = [address(account)];
  const [staked, earned, unstakeCount] = await Promise.all([
    one(tronWeb, locker, "stakedOf(address)", who),
    one(tronWeb, locker, "earned(address)", who),
    one(tronWeb, locker, "unstakeCount(address)", who),
  ]);
  return { staked, earned, unstakeCount };
};

/** UdawgV2 balance of one account, in base units. */
export const readBalance = (
  tronWeb: TronWebLike,
  network: Network,
  account: string,
): Promise<bigint> =>
  one(tronWeb, addressOf(network, "UdawgV2"), "balanceOf(address)", [address(account)]);

/** UdawgV2 holder reward (tax share) owed to one account, in base units. */
export const readTokenReward = (
  tronWeb: TronWebLike,
  network: Network,
  account: string,
): Promise<bigint> =>
  one(tronWeb, addressOf(network, "UdawgV2"), "earned(address)", [address(account)]);
