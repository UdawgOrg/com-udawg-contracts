/** ==============================================================
 * 📏 Energy estimate
 * ---------------------------------------------------------------
 * Measures energy_used for every catalog method of every deployed
 * contract on one network with triggerconstantcontract (nothing is
 * signed or sent), and works out the per-call cap of §9.3 and, when
 * a daily budget is set, the TRX the paying account should stake.
 *
 * ---------------------------------------------------------------
 * Copyright 2026 Astitv Singh <https://github.com/astitvsingh>.
 * SPDX-License-Identifier: Apache-2.0
 * ============================================================== */

import { originEnergyLimitFor, stakeSunFor } from "../../src/energy/stake.js";
import type { ContractName } from "../../src/types/contract-name.js";
import type { EnergyTotals } from "../../src/types/energy-totals.js";
import { toCallValue } from "../../src/units.js";
import { ESTIMATE_CATALOG, type EstimateActors } from "./catalog.js";

/** What a node answers to triggerconstantcontract, as far as the estimate reads it. */
interface ConstantAnswer {
  result?: { result?: boolean; message?: string };
  energy_used?: number;
  transaction?: { ret?: { ret?: string }[] };
}

/** The node calls the estimate needs. */
export interface EstimateNode {
  triggerConstantContract(
    contractAddress: string,
    functionSelector: string,
    options: { callValue?: number },
    parameter: { type: string; value: string }[],
    issuerAddress: string,
  ): Promise<ConstantAnswer>;
}

/** One method's measurement. */
export type MethodEstimate = { readonly energyUsed: string } | { readonly error: string };

/** One contract's measurements. */
export interface ContractEstimate {
  readonly address: string;
  readonly methods: Readonly<Record<string, MethodEstimate>>;
  /** Twice the most energy any measured method used, or null when none succeeded. */
  readonly suggestedOriginEnergyLimit: string | null;
}

const sleep = (ms: number): Promise<void> =>
  new Promise((resolve) => {
    setTimeout(resolve, ms);
  });

/** Retries a node call that the public API rate-limited (HTTP 429), waiting longer each time. */
export const withBackoff = async <T>(
  call: () => Promise<T>,
  waitMs = 1500,
  tries = 5,
): Promise<T> => {
  for (let attempt = 1; ; attempt += 1) {
    try {
      return await call();
    } catch (error) {
      if (attempt >= tries || !String(error).includes("429")) throw error;
      await sleep(waitMs * 2 ** (attempt - 1));
    }
  }
};

const message = (error: unknown): string =>
  error instanceof Error ? error.message : String(error);

const decode = (text: string | undefined): string => {
  if (text === undefined) return "the node refused the call";
  return /^[0-9a-f]+$/i.test(text) && text.length % 2 === 0
    ? Buffer.from(text, "hex").toString("utf8")
    : text;
};

/** Measures every catalog method of one contract. */
export const estimateContract = async (
  node: EstimateNode,
  contract: ContractName,
  address: string,
  actors: EstimateActors,
): Promise<ContractEstimate> => {
  const methods: Record<string, MethodEstimate> = {};
  const used: bigint[] = [];
  for (const call of ESTIMATE_CATALOG[contract]) {
    try {
      const options =
        call.callValueSun === undefined ? {} : { callValue: toCallValue(call.callValueSun) };
      const answer = await withBackoff(() =>
        node.triggerConstantContract(
          address,
          call.method,
          options,
          call.parameter(actors),
          actors.from,
        ),
      );
      const ret = answer.transaction?.ret?.[0]?.ret;
      if (answer.result?.result !== true) {
        methods[call.method] = { error: decode(answer.result?.message) };
      } else if (ret !== undefined && ret !== "SUCESS" && ret !== "SUCCESS") {
        methods[call.method] = { error: `reverted (${ret})` };
      } else if (answer.energy_used === undefined || !Number.isSafeInteger(answer.energy_used)) {
        methods[call.method] = { error: "no energy_used in the answer" };
      } else {
        const energy = BigInt(answer.energy_used);
        used.push(energy);
        methods[call.method] = { energyUsed: energy.toString() };
      }
    } catch (error) {
      methods[call.method] = { error: message(error) };
    }
  }
  return {
    address,
    methods,
    suggestedOriginEnergyLimit: used.length === 0 ? null : originEnergyLimitFor(used).toString(),
  };
};

/** The network section of energy/estimate.json. */
export const estimateSection = (
  from: string,
  contracts: Readonly<Record<string, ContractEstimate>>,
  totals: EnergyTotals,
  dailyBudgetEnergy: bigint,
): Record<string, unknown> & { readonly stakeSunForBudget: string | null } => ({
  measuredFrom: from,
  network: {
    totalEnergyLimit: totals.totalEnergyLimit.toString(),
    totalEnergyWeight: totals.totalEnergyWeight.toString(),
  },
  dailyBudgetEnergy: dailyBudgetEnergy.toString(),
  stakeSunForBudget:
    dailyBudgetEnergy > 0n && totals.totalEnergyLimit > 0n && totals.totalEnergyWeight > 0n
      ? stakeSunFor(dailyBudgetEnergy, totals).toString()
      : null,
  contracts,
});
