/** ==============================================================
 * 📋 Energy estimate catalog
 * ---------------------------------------------------------------
 * The public methods contracts:energy:estimate measures, each with
 * realistic arguments. Amounts are bigint and become decimal
 * strings for TronWeb. A method whose call reverts for the chosen
 * account is recorded with its error, not guessed.
 *
 * ---------------------------------------------------------------
 * Copyright 2026 Astitv Singh <https://github.com/astitvsingh>.
 * SPDX-License-Identifier: Apache-2.0
 * ============================================================== */

import type { ContractName } from "../../src/types/contract-name.js";
import type { TronParameter } from "../../src/types/tron-parameter.js";
import { SUN_PER_TRX, UDAWG_BASE_PER_UDAWG, toUint256 } from "../../src/units.js";

/** Who calls and who receives in an estimate. */
export interface EstimateActors {
  readonly from: string;
  readonly to: string;
}

/** One method to measure. */
export interface EstimateCall {
  readonly method: string;
  readonly parameter: (actors: EstimateActors) => TronParameter[];
  readonly callValueSun?: bigint;
}

const uint = (value: bigint): TronParameter => ({ type: "uint256", value: toUint256(value) });
const address = (value: string): TronParameter => ({ type: "address", value });
const ONE_UDAWG = UDAWG_BASE_PER_UDAWG;
/** About 0.0015 TRX of UDAWG v1 at today's price, so a sell pays out more than 0 sun. */
const V1_SELL = 10n ** 19n;

/** Methods per contract, in a fixed order. */
export const ESTIMATE_CATALOG: Readonly<Record<ContractName, readonly EstimateCall[]>> = {
  UdawgV1: [
    { method: "transfer(address,uint256)", parameter: (a) => [address(a.to), uint(ONE_UDAWG)] },
    { method: "approve(address,uint256)", parameter: (a) => [address(a.to), uint(ONE_UDAWG)] },
    { method: "buy()", parameter: () => [], callValueSun: SUN_PER_TRX },
    { method: "sell(uint256)", parameter: () => [uint(V1_SELL)] },
    { method: "claimReward()", parameter: () => [] },
    { method: "burn(uint256)", parameter: () => [uint(ONE_UDAWG)] },
  ],
  UdawgV2: [
    { method: "transfer(address,uint256)", parameter: (a) => [address(a.to), uint(ONE_UDAWG)] },
    { method: "approve(address,uint256)", parameter: (a) => [address(a.to), uint(ONE_UDAWG)] },
    { method: "claim()", parameter: () => [] },
    { method: "burn(uint256)", parameter: () => [uint(ONE_UDAWG)] },
  ],
  TronStakeV2: [
    { method: "buy(uint256)", parameter: () => [uint(0n)], callValueSun: SUN_PER_TRX },
    { method: "sell(uint256,uint256)", parameter: () => [uint(ONE_UDAWG), uint(0n)] },
    { method: "batch()", parameter: () => [] },
  ],
  TRC20Stakeable: [
    { method: "stake(uint256)", parameter: () => [uint(ONE_UDAWG)] },
    { method: "requestUnstake(uint256)", parameter: () => [uint(ONE_UDAWG)] },
    { method: "claimRewards()", parameter: () => [] },
    { method: "harvest()", parameter: () => [] },
  ],
};
