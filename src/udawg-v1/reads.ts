/** ==============================================================
 * 📖 UDAWG v1 reads
 * ---------------------------------------------------------------
 * Constant calls against the live v1 token (UdawgV1 in the
 * address book). Every word decodes straight to bigint.
 *
 * HOW TO USE:
 *   const state = await readUdawgV1State(tronWeb, "mainnet");
 *   const me = await readUdawgV1Account(tronWeb, "mainnet", address);
 *
 * ---------------------------------------------------------------
 * Copyright 2026 Astitv Singh <https://github.com/astitvsingh>.
 * Author: Astitv Singh <https://github.com/astitvsingh>
 * SPDX-License-Identifier: Apache-2.0
 * ============================================================== */

import { addressOf } from "../addresses.js";
import { ContractCallError } from "../base/contract-call-error.js";
import { callWords } from "../reads.js";
import type { Network } from "../types/network.js";
import type { TronParameter } from "../types/tron-parameter.js";
import type { TronWebLike } from "../types/tron-web-like.js";
import type { UdawgV1Account } from "../types/udawg-v1-account.js";
import type { UdawgV1State } from "../types/udawg-v1-state.js";
import { toUint256 } from "../units.js";

const view = async (
  tronWeb: TronWebLike,
  network: Network,
  method: string,
  parameter: TronParameter[] = [],
): Promise<bigint> => {
  const [word] = await callWords(tronWeb, addressOf(network, "UdawgV1"), method, parameter, 1);
  if (word === undefined) throw new ContractCallError(method, "empty result");
  return word;
};

const address = (value: string): TronParameter => ({ type: "address", value });

/** Reads every v1 view that buy, sell and reward quotes need. */
export const readUdawgV1State = async (
  tronWeb: TronWebLike,
  network: Network,
): Promise<UdawgV1State> => {
  const [reserve, totalSupply, circulatingSupply, hodlSupply, buyFee, sellFee, claimPeriod] =
    await Promise.all(
      [
        "reserve()",
        "totalSupply()",
        "circulatingSupply()",
        "hodlSupply()",
        "buyFees()",
        "sellFees()",
        "claimPeriod()",
      ].map((method) => view(tronWeb, network, method)),
    );
  if (
    reserve === undefined ||
    totalSupply === undefined ||
    circulatingSupply === undefined ||
    hodlSupply === undefined ||
    buyFee === undefined ||
    sellFee === undefined ||
    claimPeriod === undefined
  ) {
    throw new ContractCallError("readUdawgV1State", "missing view");
  }
  return { reserve, totalSupply, circulatingSupply, hodlSupply, buyFee, sellFee, claimPeriod };
};

/** Reads one holder's v1 balance and last claim time. */
export const readUdawgV1Account = async (
  tronWeb: TronWebLike,
  network: Network,
  account: string,
): Promise<UdawgV1Account> => {
  const who = [address(account)];
  const [balance, prevClaim] = await Promise.all([
    view(tronWeb, network, "balanceOf(address)", who),
    view(tronWeb, network, "prevClaimOf(address)", who),
  ]);
  return { balance, prevClaim };
};

/** Calls exchangeValue(uint256) on the v1 token. */
export const readUdawgV1ExchangeValue = (
  tronWeb: TronWebLike,
  network: Network,
  trxSun: bigint,
): Promise<bigint> =>
  view(tronWeb, network, "exchangeValue(uint256)", [{ type: "uint256", value: toUint256(trxSun) }]);
