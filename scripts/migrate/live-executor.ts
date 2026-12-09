/** ==============================================================
 * ⚡ Live executor
 * ---------------------------------------------------------------
 * Sends each deploy and call from the first Hardhat signer on the
 * local node (tre). `substitutes` lets the tests swap a contract
 * for its clock harness (TronStakeV2 -> TronStakeV2Clock) while
 * the book still records the production name.
 *
 * ---------------------------------------------------------------
 * Copyright 2026 Astitv Singh <https://github.com/astitvsingh>.
 * Author: Astitv Singh <https://github.com/astitvsingh>
 * SPDX-License-Identifier: Apache-2.0
 * ============================================================== */

import "@nomicfoundation/hardhat-ethers";
import type { HardhatRuntimeEnvironment } from "hardhat/types";
import { isBase58, toBase58, toHex } from "./tron-address.js";
import type { Executor, StepArg } from "./types.js";

const SIGNER = /^signer:(\d+)$/;

const toCallArg = (arg: StepArg): StepArg =>
  typeof arg === "string" && isBase58(arg) ? toHex(arg) : arg;

/** An executor that sends real transactions through hre.ethers. */
export const liveExecutor = (
  hre: HardhatRuntimeEnvironment,
  substitutes: Readonly<Record<string, string>> = {},
): Executor => {
  const artifactOf = (contract: string): string => substitutes[contract] ?? contract;
  const overrides = (valueSun: bigint): { value?: bigint } =>
    valueSun > 0n ? { value: valueSun } : {};
  return {
    async deploy(contract, args, valueSun) {
      const deployed = await hre.ethers.deployContract(
        artifactOf(contract),
        args.map(toCallArg),
        overrides(valueSun),
      );
      await deployed.waitForDeployment();
      return toBase58(await deployed.getAddress());
    },
    async call(contract, address, signature, args, valueSun) {
      const instance = await hre.ethers.getContractAt(artifactOf(contract), toHex(address));
      const callArgs: unknown[] = args.map(toCallArg);
      if (valueSun > 0n) callArgs.push({ value: valueSun });
      const tx = (await instance.getFunction(signature)(...callArgs)) as {
        wait: () => Promise<unknown>;
      };
      await tx.wait();
    },
    async account(name, spec) {
      const signer = SIGNER.exec(spec);
      if (signer === null) {
        if (!isBase58(spec)) throw new Error(`params account "${name}" is not a TRON address`);
        return spec;
      }
      const signers = await hre.ethers.getSigners();
      const picked = signers[Number(signer[1])];
      if (picked === undefined) throw new Error(`params account "${name}": no ${spec}`);
      return toBase58(picked.address);
    },
    async hasCode(address) {
      return (await hre.ethers.provider.getCode(toHex(address))) !== "0x";
    },
  };
};
