/** ==============================================================
 * 🧰 Hardhat fixture
 * ---------------------------------------------------------------
 * Deploys the v2 suite on the local TRON node by running the real
 * migrations in migrations/ (001 to 005, §7 order) with
 * migrations/params/tre.json, so every test also exercises the
 * deploy path. The locker and the reserve are swapped for their
 * clock harnesses, so tests can pass 12 hours and 15 days without
 * a patched node. The book stays in memory.
 *
 * HOW TO RUN:
 *   npm run hardhat:test
 *
 * ---------------------------------------------------------------
 * Copyright 2026 Astitv Singh <https://github.com/astitvsingh>.
 * Author: Astitv Singh <https://github.com/astitvsingh>
 * SPDX-License-Identifier: Apache-2.0
 * ============================================================== */

import "@nomicfoundation/hardhat-ethers";
import "@nomicfoundation/hardhat-chai-matchers";
import hre from "hardhat";
import type { HardhatEthersSigner } from "@nomicfoundation/hardhat-ethers/signers.js";
import { toHex } from "../../scripts/migrate/tron-address.js";
import { runMigrations } from "../../scripts/migrate/runner.js";
import type {
  MockTRC20,
  TRC20StakeableClock,
  TronStakeV2Clock,
  UdawgV2,
} from "../../types/typechain/index.js";

export const { ethers } = hre;

export const SUN = 1_000_000n;
export const DAY = 24n * 60n * 60n;
export const HOUR = 60n * 60n;
export const BPS = 10_000n;
export const OPENING_TRX = 1_000n * SUN;
export const OPENING_MINT = 1_000_000_000_000n;
export const RENT_BPS_PER_DAY = 10n;

export interface Actors {
  deployer: HardhatEthersSigner;
  timelock: HardhatEthersSigner;
  alice: HardhatEthersSigner;
  bob: HardhatEthersSigner;
  carol: HardhatEthersSigner;
  keeper: HardhatEthersSigner;
}

export interface System extends Actors {
  token: UdawgV2;
  locker: TRC20StakeableClock;
  stake: TronStakeV2Clock;
}

const at = <T>(list: T[], index: number): T => {
  const value = list[index];
  if (value === undefined) throw new Error(`missing signer ${String(index)}`);
  return value;
};

export const actors = async (): Promise<Actors> => {
  const signers = await ethers.getSigners();
  return {
    deployer: at(signers, 0),
    timelock: at(signers, 1),
    alice: at(signers, 2),
    bob: at(signers, 3),
    carol: at(signers, 4),
    keeper: at(signers, 5),
  };
};

export const deployToken = async (timelock: string): Promise<UdawgV2> =>
  await ethers.deployContract("UdawgV2", [timelock]);

export const deployMock = async (): Promise<MockTRC20> => await ethers.deployContract("MockTRC20");

export const deployLocker = async (asset: string): Promise<TRC20StakeableClock> =>
  await ethers.deployContract("TRC20StakeableClock", [asset]);

/** Clock harnesses in place of the production contracts. */
export const CLOCKS = {
  TronStakeV2: "TronStakeV2Clock",
  TRC20Stakeable: "TRC20StakeableClock",
} as const;

/** Runs migrations up to `to` in memory and attaches the contracts. */
const migrateTo = async (to: string): Promise<System> => {
  const people = await actors();
  const { book } = await runMigrations({
    network: "tre",
    hre,
    to,
    substitutes: CLOCKS,
    bookFile: null,
    log: () => undefined,
  });
  const addressOf = (name: string): string => {
    const address = book.contracts[name];
    if (address === undefined || address === null) throw new Error(`${name} not deployed`);
    return toHex(address);
  };
  return {
    ...people,
    token: await ethers.getContractAt("UdawgV2", addressOf("UdawgV2")),
    locker: await ethers.getContractAt("TRC20StakeableClock", addressOf("TRC20Stakeable")),
    stake: await ethers.getContractAt("TronStakeV2Clock", addressOf("TronStakeV2")),
  };
};

/** Migrations 001 to 004: deployed and bound, not opened. */
export const deployClosed = async (): Promise<System> => await migrateTo("004");

/** Migrations 001 to 005: opened at OPENING_TRX / OPENING_MINT. */
export const deployOpen = async (): Promise<System> => await migrateTo("005");

export const tax = (amount: bigint, taxBps = 10n): bigint => (amount * taxBps) / BPS;

export const wait = async (tx: Promise<{ wait: () => Promise<unknown> }>): Promise<void> => {
  await (await tx).wait();
};
