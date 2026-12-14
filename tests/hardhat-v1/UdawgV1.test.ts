/** ==============================================================
 * 🐶 UDAWG v1 (exact live source) against the package math
 * ---------------------------------------------------------------
 * Deploys contracts/udawg-v1 (tron-solc 0.5.18, the settings the
 * live token TFLBD1LgA9aqeJqiiUnHAd9q3CUpqvop3k was verified with)
 * on TRE and checks that every function in src/udawg-v1/math.ts
 * gives the same base units as the bytecode: fee tiers, buy with
 * and without the 108 TRX bonus, sell, holder rewards and
 * exchangeValue.
 *
 * Rewards depend on the block time of the claim. Each test reads
 * prevClaimOf after the transaction, which is that block time, and
 * feeds it to the math, so the comparison is exact.
 *
 * HOW TO RUN:
 *   npm run hardhat:test -- tests/hardhat-v1/UdawgV1.test.ts
 *
 * ---------------------------------------------------------------
 * Copyright 2026 Astitv Singh <https://github.com/astitvsingh>.
 * Author: Astitv Singh <https://github.com/astitvsingh>
 * SPDX-License-Identifier: Apache-2.0
 * ============================================================== */

import "@nomicfoundation/hardhat-ethers";
import "@nomicfoundation/hardhat-chai-matchers";
import { expect } from "chai";
import hre from "hardhat";
import type { HardhatEthersSigner } from "@nomicfoundation/hardhat-ethers/signers.js";
import {
  UDAWG_V1_AIRDROP,
  udawgV1ExchangeValue,
  udawgV1FeeTier,
  udawgV1PendingReward,
  udawgV1QuoteBuy,
  udawgV1QuoteSell,
} from "../../src/udawg-v1/math.js";
import type { UdawgV1Account } from "../../src/types/udawg-v1-account.js";
import type { UdawgV1State } from "../../src/types/udawg-v1-state.js";
import type { UpDawg } from "../../types/typechain-v1/index.js";

const { ethers } = hre;

const SUN = 1_000_000n;
const OPENING_TRX = 100n * SUN;
const CLAIM_PERIOD = 86_400n;
/** The live constructor arguments, as Tronscan records them, except launch time. */
const LIVE_ARGS = ["UpDawg", "UDAWG", 6, 21n, CLAIM_PERIOD] as const;
const FAR_FUTURE = 4_102_444_800n; // 2100-01-01

const wait = async (tx: Promise<{ wait: () => Promise<unknown> }>): Promise<void> => {
  await (await tx).wait();
};

const sleep = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

const signer = (list: HardhatEthersSigner[], index: number): HardhatEthersSigner => {
  const value = list[index];
  if (value === undefined) throw new Error(`missing signer ${String(index)}`);
  return value;
};

const deploy = async (launchTime: bigint): Promise<UpDawg> =>
  await ethers.deployContract("UpDawg", [...LIVE_ARGS, launchTime], { value: OPENING_TRX });

const stateOf = async (token: UpDawg): Promise<UdawgV1State> => ({
  reserve: await token.reserve(),
  totalSupply: await token.totalSupply(),
  circulatingSupply: await token.circulatingSupply(),
  hodlSupply: await token.hodlSupply(),
  buyFee: await token.buyFees(),
  sellFee: await token.sellFees(),
  claimPeriod: await token.claimPeriod(),
});

const accountOf = async (token: UpDawg, who: string): Promise<UdawgV1Account> => ({
  balance: await token.balanceOf(who),
  prevClaim: await token.prevClaimOf(who),
});

describe("UdawgV1 (exact live source)", () => {
  let deployer: HardhatEthersSigner;
  let alice: HardhatEthersSigner;
  let bob: HardhatEthersSigner;

  before(async () => {
    const signers = await ethers.getSigners();
    deployer = signer(signers, 0);
    alice = signer(signers, 2);
    bob = signer(signers, 3);
  });

  it("deploys with the live constructor and calibrates its fees to the reserve", async () => {
    const token = await deploy(1n);
    expect(await token.name()).to.equal("UpDawg");
    expect(await token.symbol()).to.equal("UDAWG");
    expect(await token.decimals()).to.equal(6n);
    expect(await token.totalSupply()).to.equal(21n * SUN);
    expect(await token.balanceOf(deployer.address)).to.equal(21n * SUN);
    expect(await token.claimPeriod()).to.equal(CLAIM_PERIOD);
    expect(await token.basisPoint()).to.equal(4n);
    expect(await token.owner()).to.equal(deployer.address);
    const state = await stateOf(token);
    expect(state.reserve).to.equal(OPENING_TRX);
    expect({ buyFee: state.buyFee, sellFee: state.sellFee }).to.deep.equal(
      udawgV1FeeTier(OPENING_TRX),
    );
  });

  it("runs the launchpad before launch: airDropClaim mints 21M, buy and sell revert", async () => {
    const token = await deploy(FAR_FUTURE);
    await wait(token.connect(alice).airDropClaim());
    expect(await token.balanceOf(alice.address)).to.equal(UDAWG_V1_AIRDROP);
    await expect(token.connect(alice).buy({ value: SUN })).to.be.reverted;
    await expect(token.connect(alice).sell(SUN)).to.be.reverted;
  });

  it("matches udawgV1QuoteBuy to the base unit, with and without the 108 TRX bonus", async () => {
    const token = await deploy(1n);

    // alice: first touch, so no reward; 108 TRX gets the 1% bonus.
    const before = await stateOf(token);
    const bonusIn = 108n * SUN;
    const bonus = udawgV1QuoteBuy(before, bonusIn);
    await wait(token.connect(alice).buy({ value: bonusIn }));
    expect(await token.balanceOf(alice.address)).to.equal(bonus.out);
    expect(await token.hodlSupply()).to.equal(before.hodlSupply + bonus.tax / 5n);
    expect(await token.balanceOf(deployer.address)).to.equal(21n * SUN + (bonus.tax * 3n) / 5n);

    const mid = await stateOf(token);
    expect(mid.reserve).to.equal(OPENING_TRX + bonusIn);
    expect({ buyFee: mid.buyFee, sellFee: mid.sellFee }).to.deep.equal(udawgV1FeeTier(mid.reserve));

    // bob: also a first touch; 50 TRX is not a multiple of 108, so no bonus.
    const plainIn = 50n * SUN;
    const plain = udawgV1QuoteBuy(mid, plainIn);
    await wait(token.connect(bob).buy({ value: plainIn }));
    expect(await token.balanceOf(bob.address)).to.equal(plain.out);
  });

  it("pays a holder exactly udawgV1PendingReward, then sells for exactly udawgV1QuoteSell", async () => {
    const token = await deploy(1n);
    await wait(token.connect(alice).buy({ value: 1_080n * SUN }));
    // Grow the pool so a few seconds earn a visible reward.
    await wait(token.connect(alice).donateReward((await token.balanceOf(alice.address)) / 4n));
    await sleep(6_000);

    const state = await stateOf(token);
    const account = await accountOf(token, alice.address);
    await wait(token.connect(alice).claimReward());
    const claimedAt = await token.prevClaimOf(alice.address);
    const reward = udawgV1PendingReward(state, account, claimedAt);
    expect(reward.minted > 0n).to.equal(true);
    expect(await token.balanceOf(alice.address)).to.equal(account.balance + reward.minted);
    expect(await token.hodlSupply()).to.equal(state.hodlSupply - reward.fromPool);
    expect(await token.totalSupply()).to.equal(state.totalSupply + reward.inflation);

    await sleep(3_000);
    const sellState = await stateOf(token);
    const seller = await accountOf(token, alice.address);
    const amount = seller.balance / 2n;
    await wait(token.connect(alice).sell(amount));
    const soldAt = await token.prevClaimOf(alice.address);
    const claim = udawgV1PendingReward(sellState, seller, soldAt);
    const quote = udawgV1QuoteSell(
      { ...sellState, totalSupply: sellState.totalSupply + claim.inflation },
      amount,
    );
    expect(await token.reserve()).to.equal(sellState.reserve - quote.out);
  });

  it("matches exchangeValue", async () => {
    const token = await deploy(1n);
    await wait(token.connect(bob).buy({ value: 216n * SUN }));
    const state = await stateOf(token);
    for (const trx of [1n, SUN, 333n * SUN]) {
      expect(await token.exchangeValue(trx)).to.equal(udawgV1ExchangeValue(state, trx));
    }
  });
});
