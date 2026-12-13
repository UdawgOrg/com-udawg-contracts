/** ==============================================================
 * 🛡️ UDAWG v2 Invariants
 * ---------------------------------------------------------------
 * Stateful multi-actor sequence checks on the real TRE node for
 * D17 & D22: TRX reserve conservation, UDAWG supply conservation,
 * locker staked-supply accounting, 30-slot cap, non-decreasing
 * price across rent/burn/donations, and absence of any pause.
 *
 * HOW TO RUN:
 *   npm run hardhat:test -- tests/hardhat/Invariants.test.ts
 *
 * ---------------------------------------------------------------
 * Copyright 2026 Astitv Singh <https://github.com/astitvsingh>.
 * Author: Astitv Singh <https://github.com/astitvsingh>
 * SPDX-License-Identifier: Apache-2.0
 * ============================================================== */

import { expect } from "chai";
import { DAY, HOUR, OPENING_MINT, SUN, type System, deployOpen, ethers, wait } from "./fixture.js";

const assertInvariants = async (system: System, label: string): Promise<void> => {
  const { token, locker, stake, deployer, timelock, alice, bob, carol, keeper } = system;
  const tokenAddr = await token.getAddress();
  const lockerAddr = await locker.getAddress();
  const stakeAddr = await stake.getAddress();

  const [reserve, liquid, frozen, delegated, unfreezing, slotsUsed, price, supply, pool] =
    await Promise.all([
      stake.reserve(),
      stake.liquid(),
      stake.frozen(),
      stake.delegated(),
      stake.unfreezing(),
      stake.slotsUsed(),
      stake.price(),
      token.totalSupply(),
      token.rewardPool(),
    ]);

  expect(reserve, `${label}: reserve identity`).to.equal(liquid + frozen + unfreezing);
  expect(delegated, `${label}: delegated <= frozen`).to.be.lessThanOrEqual(frozen);
  expect(slotsUsed, `${label}: slots <= MAX_SLOTS`).to.be.lessThanOrEqual(30n);
  expect(await token.balanceOf(tokenAddr), `${label}: rewardPool backing`).to.equal(pool);
  expect(await token.balanceOf(stakeAddr), `${label}: TronStakeV2 holds zero token`).to.equal(0n);

  const actorsList = [deployer, timelock, alice, bob, carol, keeper];
  const actorBalances = await Promise.all(
    actorsList.map((actor) => token.balanceOf(actor.address)),
  );
  const lockerBalance = await token.balanceOf(lockerAddr);
  const sumBalances = actorBalances.reduce((sum, v) => sum + v, 0n) + lockerBalance + pool;
  expect(sumBalances, `${label}: supply conservation`).to.equal(supply);

  const actorStaked = await Promise.all(actorsList.map((actor) => locker.stakedOf(actor.address)));
  const sumStaked = actorStaked.reduce((sum, v) => sum + v, 0n);
  expect(await locker.stakedSupply(), `${label}: stakedSupply conservation`).to.equal(sumStaked);

  if (supply > 0n) {
    expect(price, `${label}: price identity`).to.equal((reserve * 10n ** 18n) / supply);
  }
};

describe("UDAWG v2 Invariants", () => {
  it("exposes no pause or freeze entry points in any v2 contract (D22)", async () => {
    for (const contractName of ["UdawgV2", "TronStakeV2", "TRC20Stakeable"] as const) {
      const { interface: abi } = await ethers.getContractFactory(contractName);
      const suspicious = abi.fragments
        .filter((fragment) => fragment.type === "function")
        .map((fragment) => (fragment as unknown as { name: string }).name)
        .filter((name) => /pause|freezeAccount|blacklist/i.test(name));
      expect(suspicious, `${contractName} must remain unpausable`).to.deep.equal([]);
    }
  });

  it("preserves reserve, supply, stake, slot, and price invariants across full lifecycle", async () => {
    const system = await deployOpen();
    const { token, locker, stake, alice, bob, carol, keeper } = system;
    const lockerAddr = await locker.getAddress();
    await assertInvariants(system, "after open");

    await wait(token.transfer(alice.address, (OPENING_MINT * 30n) / 100n));
    await wait(stake.connect(bob).buy(0n, { value: 250n * SUN }));
    await assertInvariants(system, "after transfer + buy");

    const aliceHeld = await token.balanceOf(alice.address);
    await wait(token.connect(alice).approve(lockerAddr, aliceHeld));
    await wait(locker.connect(alice).stake(aliceHeld));
    const bobHeld = await token.balanceOf(bob.address);
    await wait(token.connect(bob).approve(lockerAddr, bobHeld / 2n));
    await wait(locker.connect(bob).stake(bobHeld / 2n));
    await assertInvariants(system, "after dual stakes");

    await wait(stake.connect(keeper).batch());
    await assertInvariants(system, "after first batch freeze");

    const priceBeforeRent = await stake.price();
    const rentAmount = 100n * SUN;
    const rentCost = await stake.rentCost(rentAmount, 2n);
    await wait(stake.connect(carol).rent(carol.address, rentAmount, 2n, { value: rentCost }));
    expect(await stake.price()).to.be.greaterThanOrEqual(priceBeforeRent);
    await assertInvariants(system, "after rental");

    await wait(stake.warp(2n * DAY + HOUR));
    await wait(stake.endRental(0n));
    await assertInvariants(system, "after endRental");

    const aliceStaked = await locker.stakedOf(alice.address);
    await wait(locker.connect(alice).requestUnstake(aliceStaked / 2n));
    await wait(stake.connect(keeper).batch());
    await assertInvariants(system, "after unstake request + batch");

    await wait(locker.connect(alice).harvest());
    await wait(locker.connect(alice).claimRewards());
    await wait(locker.connect(bob).claimRewards());
    await assertInvariants(system, "after harvest + claimRewards");

    await wait(locker.warp(15n * DAY));
    await wait(stake.warp(15n * DAY));
    await wait(stake.connect(keeper).batch());
    await wait(locker.connect(alice).claimUnstake(0n));
    await assertInvariants(system, "after expired unfreeze batch + claimUnstake");

    const priceBeforeBurn = await stake.price();
    await wait(token.connect(alice)["burn(uint256)"]((await token.balanceOf(alice.address)) / 2n));
    expect(await stake.price()).to.be.greaterThanOrEqual(priceBeforeBurn);
    await assertInvariants(system, "after holder burn");

    const bobRemaining = await token.balanceOf(bob.address);
    await wait(stake.connect(bob).sell(bobRemaining / 2n, 0n));
    await wait(token.connect(alice).claim());
    await assertInvariants(system, "after sell + claim");
  });
});
