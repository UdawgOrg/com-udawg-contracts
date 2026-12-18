/** ==============================================================
 * 🧪 Migrations
 * ---------------------------------------------------------------
 * The numbered files in migrations/ and the runner: strict file
 * order, live runs on tre that record each step and resume, the
 * refusal to go on after an applied file was edited, the
 * deterministic multisig proposals for shasta and mainnet, and
 * migrate:record.
 *
 * HOW TO RUN:
 *   npm run hardhat:test -- tests/hardhat/Migrations.test.ts
 *
 * ---------------------------------------------------------------
 * Copyright 2026 Astitv Singh <https://github.com/astitvsingh>.
 * Author: Astitv Singh <https://github.com/astitvsingh>
 * SPDX-License-Identifier: Apache-2.0
 * ============================================================== */

import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { expect } from "chai";
import hre from "hardhat";
import { readBook, writeBook } from "../../scripts/migrate/book.js";
import { listMigrationFiles, loadCatalog } from "../../scripts/migrate/catalog.js";
import { loadParams } from "../../scripts/migrate/params.js";
import { migrationStatus, recordMigration, runMigrations } from "../../scripts/migrate/runner.js";
import { toBase58, toHex } from "../../scripts/migrate/tron-address.js";
import type { NetworkParams } from "../../scripts/migrate/types.js";
import { CLOCKS, OPENING_MINT, OPENING_TRX, RENT_BPS_PER_DAY, actors, ethers } from "./fixture.js";

const ROOT = hre.config.paths.root;
const HEADER = "SPDX-License-Identifier: Apache-2.0";
const quiet = (): undefined => undefined;

const tempDir = (): string => fs.mkdtempSync(path.join(os.tmpdir(), "udawg-migrate-"));

/** Mainnet-shaped params with a real-looking timelock for proposal tests. */
const proposalParams = async (): Promise<NetworkParams> => {
  const { timelock } = await actors();
  return {
    accounts: { timelock: toBase58(timelock.address) },
    amounts: {
      rentBpsPerDay: RENT_BPS_PER_DAY.toString(),
      openingMint: OPENING_MINT.toString(),
      openingTrxSun: OPENING_TRX.toString(),
    },
  };
};

describe("Migrations", () => {
  describe("catalog", () => {
    it("numbers the files 001, 002, ... in order, each with the license header", async () => {
      const catalog = await loadCatalog(ROOT);
      expect(catalog.map((entry) => `${entry.id}-${entry.name}`)).to.deep.equal([
        "001-udawg-v2-token",
        "002-udawg-v2-locker",
        "003-udawg-v2-reserve",
        "004-udawg-v2-bind",
        "005-udawg-v2-open",
      ]);
      for (const entry of catalog) {
        expect(fs.readFileSync(path.join(ROOT, entry.file), "utf8")).to.contain(HEADER);
        expect(entry.sha256).to.match(/^[0-9a-f]{64}$/);
      }
    });

    it("rejects a gap, a repeat or a badly named file", () => {
      const dir = tempDir();
      fs.writeFileSync(path.join(dir, "001-a.ts"), "");
      fs.writeFileSync(path.join(dir, "003-c.ts"), "");
      expect(() => listMigrationFiles(dir)).to.throw("expected number 002, found 003");
      fs.renameSync(path.join(dir, "003-c.ts"), path.join(dir, "002_C.ts"));
      expect(() => listMigrationFiles(dir)).to.throw("name it NNN-kebab-name.ts");
    });

    it("keeps tre params equal to the fixture constants", () => {
      const params = loadParams(ROOT, "tre");
      expect(params.accounts.timelock).to.equal("signer:1");
      expect(params.amounts.rentBpsPerDay).to.equal(RENT_BPS_PER_DAY.toString());
      expect(params.amounts.openingMint).to.equal(OPENING_MINT.toString());
      expect(params.amounts.openingTrxSun).to.equal(OPENING_TRX.toString());
    });

    it("leaves shasta and mainnet params undecided until they are set on purpose", () => {
      for (const network of ["shasta", "mainnet"] as const) {
        const params = loadParams(ROOT, network);
        expect(params.accounts.timelock).to.equal(null);
      }
    });
  });

  describe("live on tre", () => {
    it("records each migration, resumes from the last one and runs nothing twice", async () => {
      const bookFile = path.join(tempDir(), "tre.json");
      const first = await runMigrations({
        network: "tre",
        hre,
        to: "003",
        substitutes: CLOCKS,
        bookFile,
        log: quiet,
      });
      expect(first.ran).to.deep.equal(["001", "002", "003"]);
      expect(readBook(bookFile, "tre").migrations.map((record) => record.id)).to.deep.equal([
        "001",
        "002",
        "003",
      ]);
      expect(
        (await migrationStatus("tre", ROOT, bookFile)).map((line) => line.state),
      ).to.deep.equal(["applied", "applied", "applied", "pending", "pending"]);

      const second = await runMigrations({
        network: "tre",
        hre,
        substitutes: CLOCKS,
        bookFile,
        log: quiet,
      });
      expect(second.ran).to.deep.equal(["004", "005"]);
      const third = await runMigrations({
        network: "tre",
        hre,
        substitutes: CLOCKS,
        bookFile,
        log: quiet,
      });
      expect(third.ran).to.deep.equal([]);

      const contracts = second.book.contracts;
      const token = await ethers.getContractAt("UdawgV2", toHex(String(contracts.UdawgV2)));
      const stake = await ethers.getContractAt(
        "TronStakeV2Clock",
        toHex(String(contracts.TronStakeV2)),
      );
      expect(await token.stake()).to.equal(await stake.getAddress());
      expect(await stake.locker()).to.equal(toHex(String(contracts.TRC20Stakeable)));
      expect(await stake.reserve()).to.equal(OPENING_TRX);
    });

    it("refuses to go on after an applied migration file changed", async () => {
      const bookFile = path.join(tempDir(), "tre.json");
      const { book } = await runMigrations({
        network: "tre",
        hre,
        to: "001",
        substitutes: CLOCKS,
        bookFile,
        log: quiet,
      });
      const [record] = book.migrations;
      if (record === undefined) throw new Error("001 was not recorded");
      writeBook(bookFile, { ...book, migrations: [{ ...record, sha256: "0".repeat(64) }] });
      let message = "";
      await runMigrations({ network: "tre", hre, substitutes: CLOCKS, bookFile, log: quiet }).catch(
        (error: unknown) => {
          message = String(error);
        },
      );
      expect(message).to.contain("changed after it was applied");
    });

    it("starts again from 001 when the recorded contracts are gone (node reset)", async () => {
      const bookFile = path.join(tempDir(), "tre.json");
      const { deployer } = await actors();
      writeBook(bookFile, {
        network: "tre",
        chainId: "local",
        contracts: { UdawgV2: toBase58(deployer.address) },
        migrations: [{ id: "001", name: "udawg-v2-token", sha256: "x" }],
      });
      const result = await runMigrations({
        network: "tre",
        hre,
        to: "001",
        substitutes: CLOCKS,
        bookFile,
        log: quiet,
      });
      expect(result.ran).to.deep.equal(["001"]);
    });

    it("never runs live against shasta or mainnet", async () => {
      let message = "";
      await runMigrations({ network: "mainnet", mode: "live", hre, bookFile: null }).catch(
        (error: unknown) => {
          message = String(error);
        },
      );
      expect(message).to.contain("live runs are tre only");
    });
  });

  describe("proposals for the multisig", () => {
    it("writes the same bytes twice, with bytecode hashes and placeholders", async () => {
      const params = await proposalParams();
      const write = async (): Promise<Record<string, string>> => {
        const proposalsDir = tempDir();
        const { proposals } = await runMigrations({
          network: "mainnet",
          hre,
          params,
          bookFile: path.join(tempDir(), "mainnet.json"),
          proposalsDir,
          log: quiet,
        });
        return Object.fromEntries(
          proposals.map((file) => [path.basename(file), fs.readFileSync(file, "utf8")]),
        );
      };
      const first = await write();
      const second = await write();
      expect(first).to.deep.equal(second);
      expect(Object.keys(first)).to.deep.equal([
        "001-udawg-v2-token.json",
        "002-udawg-v2-locker.json",
        "003-udawg-v2-reserve.json",
        "004-udawg-v2-bind.json",
        "005-udawg-v2-open.json",
      ]);
      const reserve = JSON.parse(String(first["003-udawg-v2-reserve.json"])) as {
        compiler: { viaIR: boolean; evmVersion: string };
        steps: { artifact: string; bytecodeSha256: string; args: string[]; energy: unknown }[];
      };
      expect(reserve.compiler.viaIR).to.equal(true);
      expect(reserve.compiler.evmVersion).to.equal("cancun");
      expect(reserve.steps[0]?.artifact).to.equal("contracts/udawg-v2/TronStakeV2.sol:TronStakeV2");
      expect(reserve.steps[0]?.bytecodeSha256).to.match(/^0x[0-9a-f]{64}$/);
      expect(reserve.steps[0]?.args).to.deep.equal([
        "<UdawgV2>",
        "<TRC20Stakeable>",
        params.accounts.timelock,
        RENT_BPS_PER_DAY.toString(),
      ]);
      expect(reserve.steps[0]?.energy).to.deep.equal({
        deployer: null,
        consumeUserResourcePercent: 100,
        originEnergyLimit: null,
      });
      const open = JSON.parse(String(first["005-udawg-v2-open.json"])) as {
        steps: { signature: string; callValueSun: string }[];
      };
      expect(open.steps[0]?.signature).to.equal("open(uint256)");
      expect(open.steps[0]?.callValueSun).to.equal(OPENING_TRX.toString());
    });

    it("deploys from the sponsor account with the energy settings in energy/sponsorship.json", async () => {
      const params = await proposalParams();
      const { bob } = await actors();
      const sponsor = toBase58(bob.address);
      const row = (percent: number, limit: string) => ({
        address: null,
        signer: "sponsor",
        consumeUserResourcePercent: percent,
        originEnergyLimit: limit,
      });
      const { proposals } = await runMigrations({
        network: "mainnet",
        hre,
        params,
        to: "003",
        sponsorship: {
          mainnet: {
            sponsorAccount: sponsor,
            dailyBudgetEnergy: "0",
            contracts: { TronStakeV2: row(20, "400000"), UdawgV2: row(100, "0") },
          },
        },
        bookFile: null,
        proposalsDir: tempDir(),
        log: quiet,
      });
      const energyOf = (file: string): unknown =>
        (JSON.parse(fs.readFileSync(file, "utf8")) as { steps: { energy: unknown }[] }).steps[0]
          ?.energy;
      expect(energyOf(String(proposals[0]))).to.deep.equal({
        deployer: sponsor,
        consumeUserResourcePercent: 100,
        originEnergyLimit: null,
      });
      expect(energyOf(String(proposals[2]))).to.deep.equal({
        deployer: sponsor,
        consumeUserResourcePercent: 20,
        originEnergyLimit: "400000",
      });
    });

    it("refuses to propose with an undecided timelock or amount", async () => {
      let message = "";
      await runMigrations({
        network: "mainnet",
        hre,
        bookFile: null,
        proposalsDir: tempDir(),
        log: quiet,
      }).catch((error: unknown) => {
        message = String(error);
      });
      expect(message).to.contain("accounts.timelock is null");
    });

    it("records an executed proposal and uses its address in the next one", async () => {
      const params = await proposalParams();
      const bookFile = path.join(tempDir(), "mainnet.json");
      const { alice, bob } = await actors();
      const tokenAddress = toBase58(alice.address);

      let message = "";
      await recordMigration({
        network: "mainnet",
        id: "002",
        addresses: {},
        bookFile,
        params,
      }).catch((error: unknown) => {
        message = String(error);
      });
      expect(message).to.contain("the next migration to record is 001");

      message = "";
      await recordMigration({
        network: "mainnet",
        id: "001",
        addresses: { TronStakeV2: toBase58(bob.address) },
        bookFile,
        params,
      }).catch((error: unknown) => {
        message = String(error);
      });
      expect(message).to.contain("missing [UdawgV2]");

      await recordMigration({
        network: "mainnet",
        id: "001",
        addresses: { UdawgV2: tokenAddress },
        bookFile,
        params,
      });
      expect(readBook(bookFile, "mainnet").contracts.UdawgV2).to.equal(tokenAddress);

      const proposalsDir = tempDir();
      const { ran, proposals } = await runMigrations({
        network: "mainnet",
        hre,
        params,
        bookFile,
        proposalsDir,
        to: "002",
        log: quiet,
      });
      expect(ran).to.deep.equal(["002"]);
      const locker = JSON.parse(fs.readFileSync(String(proposals[0]), "utf8")) as {
        steps: { args: string[] }[];
      };
      expect(locker.steps[0]?.args).to.deep.equal([tokenAddress]);
    });
  });
});
