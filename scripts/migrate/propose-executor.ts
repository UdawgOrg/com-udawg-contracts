/** ==============================================================
 * 📜 Propose executor
 * ---------------------------------------------------------------
 * Runs a migration without touching any chain: each deploy and
 * call becomes an unsigned proposal step for the timelocked
 * multisig. A contract deployed earlier in the same run is named
 * by a <Contract> placeholder until migrate:record writes its real
 * address. Params accounts and amounts are always real values. Steps carry the sha256 of the creation bytecode, so
 * every signer can check it against their own build.
 *
 * ---------------------------------------------------------------
 * Copyright 2026 Astitv Singh <https://github.com/astitvsingh>.
 * Author: Astitv Singh <https://github.com/astitvsingh>
 * SPDX-License-Identifier: Apache-2.0
 * ============================================================== */

import { Buffer } from "node:buffer";
import { createHash } from "node:crypto";
import type { HardhatRuntimeEnvironment } from "hardhat/types";
import { isBase58 } from "./tron-address.js";
import type { DeployEnergy, Executor, ProposalStep, StepArg } from "./types.js";

const show = (arg: StepArg): string => (typeof arg === "bigint" ? arg.toString() : String(arg));

/** sha256 of a 0x hex bytecode. */
export const bytecodeSha256 = (hex: string): string =>
  `0x${createHash("sha256")
    .update(Buffer.from(hex.replace(/^0x/, ""), "hex"))
    .digest("hex")}`;

/** Users pay all energy and nobody is named: the setting for a contract with no row. */
const NO_SPONSORSHIP: DeployEnergy = {
  deployer: null,
  consumeUserResourcePercent: 100,
  originEnergyLimit: null,
};

/** An executor that collects proposal steps into `steps`. */
export const proposeExecutor = (
  hre: HardhatRuntimeEnvironment | null,
  steps: ProposalStep[],
  energyOf: (contract: string) => DeployEnergy = () => NO_SPONSORSHIP,
): Executor => ({
  async deploy(contract, args, valueSun) {
    let artifact = `<${contract}>`;
    let sha = "<not compiled>";
    if (hre !== null) {
      const built = await hre.artifacts.readArtifact(contract);
      artifact = `${built.sourceName}:${built.contractName}`;
      sha = bytecodeSha256(built.bytecode);
    }
    steps.push({
      kind: "deploy",
      contract,
      artifact,
      bytecodeSha256: sha,
      args: args.map(show),
      callValueSun: valueSun.toString(),
      energy: energyOf(contract),
    });
    return `<${contract}>`;
  },
  call(contract, address, signature, args, valueSun) {
    steps.push({
      kind: "call",
      contract,
      address,
      signature,
      args: args.map(show),
      callValueSun: valueSun.toString(),
    });
    return Promise.resolve();
  },
  account(name, spec) {
    if (!isBase58(spec)) {
      return Promise.reject(
        new Error(`params account "${name}" must be a base58 address on nile and mainnet`),
      );
    }
    return Promise.resolve(spec);
  },
  hasCode() {
    return Promise.resolve(true);
  },
});
