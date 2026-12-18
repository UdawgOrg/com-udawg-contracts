/** ==============================================================
 * ⚡ Energy entry
 * ---------------------------------------------------------------
 * Runs one energy command from .devenv/tools/contracts/energy.mjs:
 *
 *   propose <Contract> <network> [--signer creator|sponsor]
 *     writes proposals/<network>/energy-<Contract>.json from
 *     energy/sponsorship.json. Nothing is signed or sent.
 *   estimate <network> [--from <address>] [--to <address>]
 *     measures energy per method with triggerconstantcontract and
 *     writes that network's section of energy/estimate.json.
 *
 * ---------------------------------------------------------------
 * Copyright 2026 Astitv Singh <https://github.com/astitvsingh>.
 * SPDX-License-Identifier: Apache-2.0
 * ============================================================== */

import fs from "node:fs";
import path from "node:path";
import { TronWeb } from "tronweb";
import { addressOf } from "../../src/addresses.js";
import { NotDeployedError } from "../../src/base/not-deployed-error.js";
import { UDAWG_V1_CREATOR } from "../../src/energy/metric-names.js";
import { parseSponsorship } from "../../src/energy/parse.js";
import { planEnergyUpdate } from "../../src/energy/plan.js";
import { readEnergyTotals } from "../../src/energy/read-metrics.js";
import type { ContractName } from "../../src/types/contract-name.js";
import type { Network } from "../../src/types/network.js";
import { ESTIMATE_CATALOG } from "./catalog.js";
import {
  type ContractEstimate,
  type EstimateNode,
  estimateContract,
  estimateSection,
  withBackoff,
} from "./estimate.js";
import { writeEnergyProposal } from "./proposal.js";

const ROOT = process.cwd();
const HOSTS: Readonly<Record<Network, string>> = {
  mainnet: process.env.TRON_MAINNET_URL ?? "https://api.trongrid.io",
  shasta: process.env.TRON_SHASTA_URL ?? "https://api.shasta.trongrid.io",
};
const CONTRACTS = Object.keys(ESTIMATE_CATALOG) as ContractName[];

const [command = "", ...rest] = JSON.parse(process.env.ENERGY_ARGS ?? "[]") as string[];
const flag = (name: string): string | undefined => {
  const at = rest.indexOf(name);
  return at >= 0 ? rest[at + 1] : undefined;
};
const positional = rest.filter((arg, i) => !arg.startsWith("--") && !rest[i - 1]?.startsWith("--"));

const asNetwork = (value: string | undefined): Network => {
  if (value === "mainnet" || value === "shasta") return value;
  throw new Error(`unknown network "${value ?? ""}": use shasta or mainnet`);
};

const asContract = (value: string | undefined): ContractName => {
  if (CONTRACTS.includes(value as ContractName)) return value as ContractName;
  throw new Error(`unknown contract "${value ?? ""}": use ${CONTRACTS.join(", ")}`);
};

const propose = (): void => {
  const contract = asContract(positional[0]);
  const network = asNetwork(positional[1]);
  const update = planEnergyUpdate(network, contract);
  const signer = flag("--signer");
  if (signer !== undefined && signer !== update.signer) {
    throw new Error(
      `${contract} on ${network} is signed by the ${update.signer}, not the ${signer}`,
    );
  }
  const file = writeEnergyProposal(path.join(ROOT, "proposals", network), update);
  console.log(`✅ ${path.relative(ROOT, file)}: ${update.ownerAddress} signs it`);
};

const estimate = async (): Promise<void> => {
  const network = asNetwork(positional[0]);
  const from = flag("--from") ?? (network === "mainnet" ? UDAWG_V1_CREATOR : undefined);
  if (from === undefined) throw new Error(`--from <address> is needed on ${network}`);
  const apiKey = process.env.TRON_PRO_API_KEY;
  const tronWeb = new TronWeb({
    fullHost: HOSTS[network],
    ...(apiKey === undefined || apiKey === "" ? {} : { headers: { "TRON-PRO-API-KEY": apiKey } }),
  });
  const config = parseSponsorship();
  const node: EstimateNode = {
    triggerConstantContract: (address, method, options, parameter, issuer) =>
      tronWeb.transactionBuilder.triggerConstantContract(
        address,
        method,
        options,
        parameter,
        issuer,
      ) as unknown as ReturnType<EstimateNode["triggerConstantContract"]>,
  };
  const contracts: Record<string, ContractEstimate> = {};
  for (const contract of CONTRACTS) {
    let address: string;
    try {
      address = addressOf(network, contract);
    } catch (error) {
      if (error instanceof NotDeployedError) {
        console.log(`⏭️  ${contract}: not deployed on ${network}`);
        continue;
      }
      throw error;
    }
    const result = await estimateContract(node, contract, address, {
      from,
      to: flag("--to") ?? address,
    });
    contracts[contract] = result;
    for (const [method, value] of Object.entries(result.methods)) {
      console.log(
        "energyUsed" in value
          ? `✅ ${contract}.${method}: ${value.energyUsed}`
          : `⚠️  ${contract}.${method}: ${value.error}`,
      );
    }
    console.log(
      `ℹ️  ${contract}: originEnergyLimit at most ${result.suggestedOriginEnergyLimit ?? "?"}`,
    );
  }
  const totals = await withBackoff(() => readEnergyTotals(tronWeb, from));
  const section = estimateSection(
    from,
    contracts,
    totals,
    config[network]?.dailyBudgetEnergy ?? 0n,
  );
  const file = path.join(ROOT, "energy", "estimate.json");
  const current = fs.existsSync(file)
    ? (JSON.parse(fs.readFileSync(file, "utf8")) as Record<string, unknown>)
    : {};
  const next = Object.fromEntries(
    Object.entries({ ...current, [network]: section }).sort(([a], [b]) => a.localeCompare(b)),
  );
  fs.writeFileSync(file, `${JSON.stringify(next, null, 2)}\n`);
  console.log(`✅ energy/estimate.json ${network}`);
  if (section.stakeSunForBudget !== null) {
    console.log(`ℹ️  stake ${section.stakeSunForBudget} sun for the daily budget`);
  }
};

const main = async (): Promise<void> => {
  if (command === "propose") propose();
  else if (command === "estimate") await estimate();
  else throw new Error(`unknown command "${command}": use propose or estimate`);
};

main().catch((error: unknown) => {
  console.error(`❌ ${error instanceof Error ? error.message : String(error)}`);
  process.exitCode = 1;
});
