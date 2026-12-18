/** ==============================================================
 * 🧪 Energy sponsorship
 * ---------------------------------------------------------------
 * energy/sponsorship.json parses and agrees with the address book,
 * a bad value names its path, updates name the right signer and
 * never guess, builders only build, metrics stay decimal strings,
 * the §9.3 sums round the safe way, and proposals and estimates
 * come out the same on every run.
 *
 * HOW TO RUN:
 *   npm run vitest:run
 *
 * ---------------------------------------------------------------
 * Copyright 2026 Astitv Singh <https://github.com/astitvsingh>.
 * SPDX-License-Identifier: Apache-2.0
 * ============================================================== */

import { describe, expect, it } from "vitest";
import {
  ENERGY_METRICS,
  SponsorshipConfigError,
  UDAWG_V1_CREATOR,
  addressBook,
  buildEnergyUpdate,
  energyForStake,
  originEnergyLimitFor,
  parseSponsorship,
  planEnergyUpdate,
  readEnergyMetrics,
  sponsoredDailyEnergy,
  sponsorship,
  stakeSunFor,
} from "../../src/index.js";
import type { ContractName, TronWebEnergyLike } from "../../src/index.js";
import { energyProposal } from "../../scripts/energy/proposal.js";
import { estimateContract, estimateSection, withBackoff } from "../../scripts/energy/estimate.js";

const V1 = "TFLBD1LgA9aqeJqiiUnHAd9q3CUpqvop3k";
const SPONSOR = "TJRabPrwbZy45sbavfcjinPJC18kjpRTv8";

/** A sponsorship JSON with one change applied to mainnet UdawgV1. */
const withV1 = (row: Record<string, unknown>, extra: Record<string, unknown> = {}): unknown => ({
  mainnet: {
    sponsorAccount: null,
    dailyBudgetEnergy: "0",
    ...extra,
    contracts: {
      UdawgV1: {
        address: V1,
        signer: "creator",
        consumeUserResourcePercent: 100,
        originEnergyLimit: "0",
        ...row,
      },
    },
  },
});

const message = (run: () => unknown): string => {
  try {
    run();
  } catch (error) {
    return error instanceof Error ? error.message : String(error);
  }
  return "";
};

describe("energy/sponsorship.json", () => {
  it("parses the shipped file with energy as bigint", () => {
    const config = parseSponsorship();
    expect(config.mainnet?.contracts.UdawgV1).toEqual({
      address: V1,
      signer: "creator",
      consumeUserResourcePercent: 100,
      originEnergyLimit: 0n,
    });
    expect(config.mainnet?.dailyBudgetEnergy).toBe(0n);
    expect(config.shasta?.contracts.UdawgV1).toBeUndefined();
    expect(parseSponsorship(sponsorship)).toEqual(config);
  });

  it("agrees with the address book on every network", () => {
    const config = parseSponsorship();
    for (const network of ["mainnet", "shasta"] as const) {
      for (const [name, setting] of Object.entries(config[network]?.contracts ?? {})) {
        const booked = addressBook(network).contracts[name as ContractName];
        expect(setting.address, `${network}.${name}`).toBe(booked);
      }
    }
  });

  it("names the path of a bad value", () => {
    expect(message(() => parseSponsorship(withV1({ consumeUserResourcePercent: 101 })))).toContain(
      "mainnet.contracts.UdawgV1.consumeUserResourcePercent",
    );
    expect(message(() => parseSponsorship(withV1({ originEnergyLimit: 5 })))).toContain(
      "must be a decimal string",
    );
    expect(message(() => parseSponsorship(withV1({ signer: "owner" })))).toContain(".signer");
    expect(message(() => parseSponsorship(withV1({ address: "0xabc" })))).toContain(".address");
    expect(message(() => parseSponsorship(withV1({ extra: 1 })))).toContain("not a known key");
    expect(message(() => parseSponsorship({ testnet: {} }))).toContain("(root).testnet");
    expect(() => parseSponsorship(withV1({ signer: "owner" }))).toThrow(SponsorshipConfigError);
  });

  it("refuses sponsorship without a per-call cap", () => {
    expect(message(() => parseSponsorship(withV1({ consumeUserResourcePercent: 20 })))).toContain(
      "originEnergyLimit: must be set above 0",
    );
    const ok = parseSponsorship(
      withV1({ consumeUserResourcePercent: 20, originEnergyLimit: "214274" }),
    );
    expect(ok.mainnet?.contracts.UdawgV1?.originEnergyLimit).toBe(214_274n);
  });
});

describe("planEnergyUpdate", () => {
  it("has the UDAWG v1 creator sign UDAWG v1", () => {
    const update = planEnergyUpdate("mainnet", "UdawgV1");
    expect(update.ownerAddress).toBe(UDAWG_V1_CREATOR);
    expect(update.signer).toBe("creator");
    expect(update.originEnergyLimit).toBeNull();
  });

  it("refuses an undeployed contract, an undecided sponsor or an address the book does not have", () => {
    expect(message(() => planEnergyUpdate("mainnet", "TronStakeV2"))).toContain("not deployed");
    const sponsorV1 = parseSponsorship(withV1({ signer: "sponsor" }));
    expect(message(() => planEnergyUpdate("mainnet", "UdawgV1", sponsorV1))).toContain(
      "sponsorAccount: is null",
    );
    const other = parseSponsorship(withV1({ address: SPONSOR }));
    expect(message(() => planEnergyUpdate("mainnet", "UdawgV1", other))).toContain(
      "deployments/mainnet.json has",
    );
  });

  it("uses the sponsor account once it is decided", () => {
    const config = parseSponsorship(
      withV1(
        { signer: "sponsor", consumeUserResourcePercent: 0, originEnergyLimit: "200000" },
        { sponsorAccount: SPONSOR },
      ),
    );
    const update = planEnergyUpdate("mainnet", "UdawgV1", config);
    expect(update.ownerAddress).toBe(SPONSOR);
    expect(update.originEnergyLimit).toBe(200_000n);
  });
});

/** A fake TronWeb that records builder calls and answers reads. */
const fakeTronWeb = (): { tronWeb: TronWebEnergyLike; built: unknown[][] } => {
  const built: unknown[][] = [];
  const tronWeb = {
    transactionBuilder: {
      triggerSmartContract: () => Promise.reject(new Error("unused")),
      triggerConstantContract: () => Promise.reject(new Error("unused")),
      updateSetting: (...args: unknown[]) => {
        built.push(["updateSetting", ...args]);
        return Promise.resolve({ txID: "a" });
      },
      updateEnergyLimit: (...args: unknown[]) => {
        built.push(["updateEnergyLimit", ...args]);
        return Promise.resolve({ txID: "b" });
      },
    },
    trx: {
      getContract: () =>
        Promise.resolve({
          origin_address: "41dd8f3a3d47d1b6b2cbb4b2cbf1b4b47d1b6b2cbb",
          origin_energy_limit: 10_000_000,
        }),
      getAccountResources: (account: string) =>
        Promise.resolve(
          account === UDAWG_V1_CREATOR
            ? { EnergyLimit: 1_000_000, EnergyUsed: 700_001 }
            : {
                EnergyLimit: 5,
                TotalEnergyLimit: 180_000_000_000,
                TotalEnergyWeight: 19_000_000_000,
              },
        ),
    },
    address: { fromHex: () => UDAWG_V1_CREATOR },
  } satisfies TronWebEnergyLike;
  return { tronWeb, built };
};

describe("buildEnergyUpdate", () => {
  it("builds the setting, then the cap, for the owner and signs nothing", async () => {
    const { tronWeb, built } = fakeTronWeb();
    const update = {
      ...planEnergyUpdate("mainnet", "UdawgV1"),
      consumeUserResourcePercent: 20,
      originEnergyLimit: 214_274n,
    };
    expect(await buildEnergyUpdate(tronWeb, update)).toEqual([{ txID: "a" }, { txID: "b" }]);
    expect(built).toEqual([
      ["updateSetting", V1, 20, UDAWG_V1_CREATOR],
      ["updateEnergyLimit", V1, 214_274, UDAWG_V1_CREATOR],
    ]);
  });

  it("builds only the setting while no cap is set, and refuses an absurd cap", async () => {
    const { tronWeb, built } = fakeTronWeb();
    await buildEnergyUpdate(tronWeb, planEnergyUpdate("mainnet", "UdawgV1"));
    expect(built.map((call) => call[0])).toEqual(["updateSetting"]);
    const huge = { ...planEnergyUpdate("mainnet", "UdawgV1"), originEnergyLimit: 2n ** 60n };
    await expect(buildEnergyUpdate(tronWeb, huge)).rejects.toThrow(RangeError);
  });
});

describe("readEnergyMetrics", () => {
  it("reads the contract settings and the paying account as decimal strings", async () => {
    const { tronWeb } = fakeTronWeb();
    const config = parseSponsorship(withV1({}, { dailyBudgetEnergy: "1000000" }));
    const samples = await readEnergyMetrics(tronWeb, "mainnet", config);
    expect(samples).toEqual([
      {
        name: ENERGY_METRICS.consumeUserResourcePercent,
        labels: { contract: "UdawgV1", address: V1 },
        value: "0",
      },
      {
        name: ENERGY_METRICS.originEnergyLimit,
        labels: { contract: "UdawgV1", address: V1 },
        value: "10000000",
      },
      {
        name: ENERGY_METRICS.sponsorLimit,
        labels: { account: UDAWG_V1_CREATOR },
        value: "1000000",
      },
      { name: ENERGY_METRICS.sponsorUsed, labels: { account: UDAWG_V1_CREATOR }, value: "700001" },
      {
        name: ENERGY_METRICS.budgetUsedRatio,
        labels: { account: UDAWG_V1_CREATOR },
        value: "0.700001",
      },
    ]);
  });

  it("leaves the ratio out while there is no budget", async () => {
    const { tronWeb } = fakeTronWeb();
    const samples = await readEnergyMetrics(tronWeb, "mainnet");
    expect(samples.map((s) => s.name)).not.toContain(ENERGY_METRICS.budgetUsedRatio);
  });
});

describe("energy budget math (§9.3)", () => {
  const totals = { totalEnergyLimit: 180_000_000_000n, totalEnergyWeight: 19_000_000_000n };

  it("counts only the owner's share and rounds up", () => {
    expect(
      sponsoredDailyEnergy(
        [
          { callsPerDay: 30n, energyPerCall: 74_952n },
          { callsPerDay: 3n, energyPerCall: 1n },
        ],
        70,
      ),
    ).toBe(674_569n);
    expect(sponsoredDailyEnergy([{ callsPerDay: 9n, energyPerCall: 9n }], 100)).toBe(0n);
    expect(() => sponsoredDailyEnergy([], 101)).toThrow(RangeError);
  });

  it("stakes whole TRX with 30% headroom and never too little", () => {
    const sun = stakeSunFor(1_000_000n, totals);
    expect(sun % 1_000_000n).toBe(0n);
    expect(energyForStake(sun, totals)).toBeGreaterThanOrEqual(1_300_000n);
    expect(stakeSunFor(0n, totals)).toBe(0n);
    expect(() => stakeSunFor(1n, { totalEnergyLimit: 0n, totalEnergyWeight: 1n })).toThrow();
  });

  it("caps a call at twice the hungriest method", () => {
    expect(originEnergyLimitFor([74_952n, 107_137n, 22_512n])).toBe(214_274n);
    expect(originEnergyLimitFor([])).toBe(0n);
  });
});

describe("energy scripts", () => {
  it("writes the same proposal for the same config", () => {
    const update = {
      ...planEnergyUpdate("mainnet", "UdawgV1"),
      consumeUserResourcePercent: 20,
      originEnergyLimit: 214_274n,
    };
    const first = JSON.stringify(energyProposal(update));
    expect(JSON.stringify(energyProposal(update))).toBe(first);
    const proposal = energyProposal(update) as { steps: Record<string, unknown>[] };
    expect(proposal.steps).toEqual([
      {
        kind: "updateSetting",
        transaction: "UpdateSettingContract",
        contractAddress: V1,
        ownerAddress: UDAWG_V1_CREATOR,
        consumeUserResourcePercent: 20,
      },
      {
        kind: "updateEnergyLimit",
        transaction: "UpdateEnergyLimitContract",
        contractAddress: V1,
        ownerAddress: UDAWG_V1_CREATOR,
        originEnergyLimit: "214274",
      },
    ]);
  });

  it("records energy per method, keeps errors, and suggests the cap", async () => {
    const answers: Record<string, unknown> = {
      "transfer(address,uint256)": { result: { result: true }, energy_used: 74_952 },
      "approve(address,uint256)": { result: { result: true }, energy_used: 22_512 },
      "buy()": { result: { result: true }, energy_used: 99_846 },
      "sell(uint256)": {
        result: { result: true },
        energy_used: 900,
        transaction: { ret: [{ ret: "REVERT" }] },
      },
      "claimReward()": { result: { result: false, message: "6f6f7073" } },
    };
    const calls: { method: string; options: unknown }[] = [];
    const node = {
      triggerConstantContract: (
        _address: string,
        method: string,
        options: { callValue?: number },
      ) => {
        calls.push({ method, options });
        const answer = answers[method];
        return answer === undefined
          ? Promise.reject(new Error("boom"))
          : Promise.resolve(answer as { energy_used?: number });
      },
    };
    const result = await estimateContract(node, "UdawgV1", V1, { from: UDAWG_V1_CREATOR, to: V1 });
    expect(result.methods).toEqual({
      "transfer(address,uint256)": { energyUsed: "74952" },
      "approve(address,uint256)": { energyUsed: "22512" },
      "buy()": { energyUsed: "99846" },
      "sell(uint256)": { error: "reverted (REVERT)" },
      "claimReward()": { error: "oops" },
      "burn(uint256)": { error: "boom" },
    });
    expect(result.suggestedOriginEnergyLimit).toBe("199692");
    expect(calls.find((c) => c.method === "buy()")?.options).toEqual({ callValue: 1_000_000 });

    const section = estimateSection(
      UDAWG_V1_CREATOR,
      { UdawgV1: result },
      {
        totalEnergyLimit: 180_000_000_000n,
        totalEnergyWeight: 19_000_000_000n,
      },
      0n,
    );
    expect(section.stakeSunForBudget).toBeNull();
  });

  it("retries a rate-limited call and gives up on other errors", async () => {
    let tries = 0;
    const value = await withBackoff(() => {
      tries += 1;
      return tries < 3 ? Promise.reject(new Error("status code 429")) : Promise.resolve("ok");
    }, 1);
    expect(value).toBe("ok");
    await expect(withBackoff(() => Promise.reject(new Error("400")), 1)).rejects.toThrow("400");
  });
});
