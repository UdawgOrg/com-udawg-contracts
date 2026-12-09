/** ==============================================================
 * 🧪 TronStakeV2
 * ---------------------------------------------------------------
 * The opening mint and its tax, buy and sell at reserve / supply,
 * the 80/20 rental split with the capped bounty, the 12-hour
 * batch interval, freezing within the liquid floor, the 30-slot
 * limit, and every timelock bound. Stake 2.0 builtins run for
 * real on the local TRON node.
 *
 * HOW TO RUN:
 *   npm run hardhat:test
 *
 * ---------------------------------------------------------------
 * Copyright 2026 Astitv Singh <https://github.com/astitvsingh>.
 * Author: Astitv Singh <https://github.com/astitvsingh>
 * SPDX-License-Identifier: Apache-2.0
 * ============================================================== */

import { expect } from "chai";
import {
  BPS,
  DAY,
  HOUR,
  OPENING_MINT,
  OPENING_TRX,
  RENT_BPS_PER_DAY,
  SUN,
  type System,
  deployClosed,
  deployOpen,
  ethers,
  tax,
  wait,
} from "./fixture.js";

/** Gives `share` of the deployer's tokens to alice and stakes what arrives. */
const aliceStakes = async (system: System, share: bigint): Promise<bigint> => {
  const { token, locker, alice } = system;
  await wait(token.transfer(alice.address, share));
  const held = await token.balanceOf(alice.address);
  await wait(token.connect(alice).approve(await locker.getAddress(), held));
  await wait(locker.connect(alice).stake(held));
  return locker.stakedOf(alice.address);
};

const half = (OPENING_MINT * 45n) / 100n;

describe("TronStakeV2", () => {
  describe("deploy and open", () => {
    it("starts with the recorded defaults and bounds", async () => {
      const { stake, token, locker, timelock, deployer } = await deployClosed();
      expect(await stake.token()).to.equal(await token.getAddress());
      expect(await stake.locker()).to.equal(await locker.getAddress());
      expect(await stake.timelock()).to.equal(timelock.address);
      expect(await stake.deployer()).to.equal(deployer.address);
      expect(await stake.opened()).to.equal(false);
      expect(await stake.liquidFloorBps()).to.equal(2_000n);
      expect(await stake.neverMintBps()).to.equal(2_000n);
      expect(await stake.bountyBps()).to.equal(100n);
      expect(await stake.bountyCapSun()).to.equal(10n * SUN);
      expect(await stake.rentBpsPerDay()).to.equal(RENT_BPS_PER_DAY);
      expect(await stake.MAX_SLOTS()).to.equal(30n);
      expect(await stake.BATCH_INTERVAL()).to.equal(12n * HOUR);
      expect(await stake.UNFREEZE_WAIT()).to.equal(14n * DAY);
      expect(await stake.MAX_RENT_DAYS()).to.equal(14n);
      expect(await stake.MIN_NEVER_MINT_BPS()).to.equal(1_000n);
      expect(await stake.MAX_BOUNTY_BPS()).to.equal(200n);
      expect(await stake.ENERGY()).to.equal(1n);
    });

    it("rejects zero constructor arguments", async () => {
      const { stake, token, locker, timelock } = await deployClosed();
      const args = [
        await token.getAddress(),
        await locker.getAddress(),
        timelock.address,
        RENT_BPS_PER_DAY,
      ];
      for (const index of [0, 1, 2]) {
        const bad = [...args];
        bad[index] = ethers.ZeroAddress;
        await expect(ethers.deployContract("TronStakeV2", bad)).to.be.revertedWithCustomError(
          stake,
          "ZeroAddress",
        );
      }
      await expect(
        ethers.deployContract("TronStakeV2", [args[0], args[1], args[2], 0n]),
      ).to.be.revertedWithCustomError(stake, "ZeroAmount");
    });

    it("keeps every trading and batch call closed until open", async () => {
      const { stake, alice } = await deployClosed();
      await expect(stake.buy(0n, { value: SUN })).to.be.revertedWithCustomError(stake, "NotOpened");
      await expect(stake.sell(1n, 0n)).to.be.revertedWithCustomError(stake, "NotOpened");
      await expect(stake.batch()).to.be.revertedWithCustomError(stake, "NotOpened");
      await expect(stake.rent(alice.address, SUN, 1n, { value: 1n })).to.be.revertedWithCustomError(
        stake,
        "NotOpened",
      );
      await expect(stake.quoteBuy(SUN)).to.be.revertedWithCustomError(stake, "NotOpened");
    });

    it("opens once, from the deployer only, and taxes the opening mint into the deployer's reward", async () => {
      const { stake, token, deployer, alice } = await deployClosed();
      await expect(
        stake.connect(alice).open(OPENING_MINT, { value: OPENING_TRX }),
      ).to.be.revertedWithCustomError(stake, "NotDeployer");
      await expect(stake.open(0n, { value: OPENING_TRX })).to.be.revertedWithCustomError(
        stake,
        "ZeroAmount",
      );
      await expect(stake.open(OPENING_MINT)).to.be.revertedWithCustomError(stake, "ZeroAmount");
      const openingTax = tax(OPENING_MINT);
      await expect(stake.open(OPENING_MINT, { value: OPENING_TRX }))
        .to.emit(stake, "Opened")
        .withArgs(deployer.address, OPENING_TRX, OPENING_MINT, openingTax);
      expect(await token.totalSupply()).to.equal(OPENING_MINT);
      expect(await token.balanceOf(deployer.address)).to.equal(OPENING_MINT - openingTax);
      expect(await token.rewardPool()).to.equal(openingTax);
      // The deployer is the only holder, so the whole opening tax is theirs (within rounding).
      expect(openingTax - (await token.earned(deployer.address))).to.be.lessThanOrEqual(1n);
      expect(await stake.reserve()).to.equal(OPENING_TRX);
      expect(await stake.price()).to.equal((OPENING_TRX * 10n ** 18n) / OPENING_MINT);
      await expect(stake.open(OPENING_MINT, { value: OPENING_TRX })).to.be.revertedWithCustomError(
        stake,
        "AlreadyOpened",
      );
    });
  });

  describe("buy and sell", () => {
    it("buys at reserve / supply, taxes the buy into the pool, and honours minOut", async () => {
      const { stake, token, alice } = await deployOpen();
      const trxIn = 10n * SUN;
      const [quoted, quotedTax] = await stake.quoteBuy(trxIn);
      const gross = (trxIn * OPENING_MINT) / OPENING_TRX;
      expect(quotedTax).to.equal(tax(gross));
      expect(quoted).to.equal(gross - tax(gross));
      await expect(
        stake.connect(alice).buy(quoted + 1n, { value: trxIn }),
      ).to.be.revertedWithCustomError(stake, "Slippage");
      const priceBefore = await stake.price();
      await expect(stake.connect(alice).buy(quoted, { value: trxIn }))
        .to.emit(stake, "Bought")
        .withArgs(alice.address, trxIn, quoted, quotedTax);
      expect(await token.balanceOf(alice.address)).to.equal(quoted);
      expect(await stake.reserve()).to.equal(OPENING_TRX + trxIn);
      expect(await stake.price()).to.be.greaterThanOrEqual(priceBefore - 1n);
      await expect(stake.buy(0n)).to.be.revertedWithCustomError(stake, "ZeroAmount");
    });

    it("sells for liquid TRX at reserve / supply, minus the tax, and honours minTrxOut", async () => {
      const { stake, token, deployer } = await deployOpen();
      const amount = OPENING_MINT / 10n;
      const [quoted, quotedTax] = await stake.quoteSell(amount);
      expect(quotedTax).to.equal(tax(amount));
      expect(quoted).to.equal((OPENING_TRX * (amount - tax(amount))) / OPENING_MINT);
      await expect(stake.sell(amount, quoted + 1n)).to.be.revertedWithCustomError(
        stake,
        "Slippage",
      );
      const supplyBefore = await token.totalSupply();
      const priceBefore = await stake.price();
      await expect(stake.sell(amount, quoted))
        .to.emit(stake, "Sold")
        .withArgs(deployer.address, amount, quoted, quotedTax);
      expect(await stake.reserve()).to.equal(OPENING_TRX - quoted);
      // The seller's tokens burn; the tax is re-minted into the pool.
      expect(await token.totalSupply()).to.equal(supplyBefore - amount + quotedTax);
      expect(await stake.price()).to.be.greaterThanOrEqual(priceBefore);
      await expect(stake.sell(0n, 0n)).to.be.revertedWithCustomError(stake, "ZeroAmount");
    });

    it("refuses a sell larger than liquid TRX instead of touching frozen TRX", async () => {
      const system = await deployOpen();
      const { stake, token, locker, alice, keeper } = system;
      await aliceStakes(system, half);
      await wait(stake.connect(keeper).batch());
      expect(await stake.frozen()).to.be.greaterThan(0n);
      // Alice leaves the locker, waits the 15 days, and claims before any batch unfreezes.
      const staked = await locker.stakedOf(alice.address);
      await wait(locker.connect(alice).requestUnstake(staked));
      await wait(locker.warp(15n * DAY));
      await wait(locker.connect(alice).claimUnstake(0n));
      const all = await token.balanceOf(system.deployer.address);
      await wait(token.transfer(alice.address, all));
      const holding = await token.balanceOf(alice.address);
      await expect(stake.connect(alice).sell(holding, 0n)).to.be.revertedWithCustomError(
        stake,
        "Liquid",
      );
    });
  });

  describe("rental", () => {
    const rentSetup = async (): Promise<System> => {
      const system = await deployOpen();
      await aliceStakes(system, half);
      await wait(system.stake.connect(system.keeper).batch());
      return system;
    };

    it("validates receiver, amount, days and exact payment", async () => {
      const { stake, bob } = await rentSetup();
      const amount = 10n * SUN;
      const cost = await stake.rentCost(amount, 2n);
      expect(cost).to.equal((amount * RENT_BPS_PER_DAY * 2n) / BPS);
      await expect(
        stake.rent(ethers.ZeroAddress, amount, 2n, { value: cost }),
      ).to.be.revertedWithCustomError(stake, "InvalidReceiver");
      await expect(
        stake.rent(await stake.getAddress(), amount, 2n, { value: cost }),
      ).to.be.revertedWithCustomError(stake, "InvalidReceiver");
      await expect(
        stake.rent(bob.address, SUN + 1n, 2n, { value: cost }),
      ).to.be.revertedWithCustomError(stake, "InvalidRentAmount");
      await expect(
        stake.rent(bob.address, amount, 0n, { value: cost }),
      ).to.be.revertedWithCustomError(stake, "InvalidRentDays");
      await expect(
        stake.rent(bob.address, amount, 15n, { value: cost }),
      ).to.be.revertedWithCustomError(stake, "InvalidRentDays");
      await expect(
        stake.rent(bob.address, amount, 2n, { value: cost - 1n }),
      ).to.be.revertedWithCustomError(stake, "RentPayment");
      await expect(
        stake.rent(bob.address, amount, 2n, { value: cost + 1n }),
      ).to.be.revertedWithCustomError(stake, "RentPayment");
      const tooMuch = (await stake.frozen()) + SUN;
      await expect(
        stake.rent(bob.address, tooMuch, 1n, { value: await stake.rentCost(tooMuch, 1n) }),
      ).to.be.revertedWithCustomError(stake, "NotEnoughFrozen");
    });

    it("keeps the rental TRX in the reserve and mints 80 percent of its value to stakers, less the bounty", async () => {
      const { stake, token, locker, bob } = await rentSetup();
      const amount = 100n * SUN;
      const cost = await stake.rentCost(amount, 14n);
      const reserveBefore = await stake.reserve();
      const supplyBefore = await token.totalSupply();
      const lockerBefore = await token.balanceOf(await locker.getAddress());
      const tokens = (cost * supplyBefore) / reserveBefore;
      const gross = (tokens * (BPS - 2_000n)) / BPS;
      const bounty = (gross * 100n) / BPS;
      await expect(stake.rent(bob.address, amount, 14n, { value: cost }))
        .to.emit(stake, "RentalCredited")
        .withArgs(cost, gross - bounty, bounty);
      expect(await stake.reserve()).to.equal(reserveBefore + cost);
      expect(await stake.delegated()).to.equal(amount);
      expect(await token.balanceOf(await locker.getAddress())).to.equal(
        lockerBefore + gross - bounty,
      );
      expect(await stake.bountyAccrued()).to.equal(bounty);
      // 20 percent is never minted, so the price rose.
      expect(await stake.price()).to.be.greaterThan((reserveBefore * 10n ** 18n) / supplyBefore);
      const rental = await stake.rentals(0n);
      expect(rental.receiver).to.equal(bob.address);
      expect(rental.amount).to.equal(amount);
    });

    it("mints nothing when nobody is staked, so the whole rental lifts the price", async () => {
      const system = await deployOpen();
      const { stake, token, locker, alice, keeper, bob } = system;
      await aliceStakes(system, half);
      await wait(stake.connect(keeper).batch());
      await wait(locker.connect(alice).requestUnstake(await locker.stakedOf(alice.address)));
      const supply = await token.totalSupply();
      const cost = await stake.rentCost(10n * SUN, 1n);
      await expect(stake.rent(bob.address, 10n * SUN, 1n, { value: cost }))
        .to.emit(stake, "RentalCredited")
        .withArgs(cost, 0n, 0n);
      expect(await token.totalSupply()).to.equal(supply);
    });

    it("ends a rental only after it expires, and anyone may end it", async () => {
      const { stake, bob, carol } = await rentSetup();
      const amount = 10n * SUN;
      await wait(stake.rent(bob.address, amount, 1n, { value: await stake.rentCost(amount, 1n) }));
      await expect(stake.connect(carol).endRental(0n)).to.be.revertedWithCustomError(
        stake,
        "RentalActive",
      );
      await expect(stake.endRental(7n)).to.be.revertedWithCustomError(stake, "UnknownRental");
      await wait(stake.warp(DAY));
      await expect(stake.connect(carol).endRental(0n))
        .to.emit(stake, "RentalEnded")
        .withArgs(0n, bob.address, amount);
      expect(await stake.delegated()).to.equal(0n);
      await expect(stake.endRental(0n)).to.be.revertedWithCustomError(stake, "UnknownRental");
    });
  });

  describe("12-hour batch", () => {
    it("freezes toward the staked share within the liquid floor", async () => {
      const system = await deployOpen();
      const { stake, keeper } = system;
      await aliceStakes(system, (OPENING_MINT * 90n) / 100n);
      const target = await stake.freezeTarget();
      const reserve = await stake.reserve();
      const floor = (reserve * 2_000n) / BPS;
      const expected = ((target < reserve - floor ? target : reserve - floor) / SUN) * SUN;
      await expect(stake.connect(keeper).batch()).to.emit(stake, "Batched");
      expect(await stake.frozen()).to.equal(expected);
      expect(await stake.liquid()).to.be.greaterThanOrEqual(floor);
      expect(await stake.reserve()).to.equal(reserve);
    });

    it("runs at most once per 12 hours and is open to anyone", async () => {
      const system = await deployOpen();
      const { stake, keeper, carol } = system;
      await wait(stake.connect(keeper).batch());
      await expect(stake.connect(carol).batch()).to.be.revertedWithCustomError(
        stake,
        "BatchTooSoon",
      );
      await wait(stake.warp(12n * HOUR - 60n));
      await expect(stake.connect(carol).batch()).to.be.revertedWithCustomError(
        stake,
        "BatchTooSoon",
      );
      await wait(stake.warp(60n));
      await expect(stake.connect(carol).batch()).to.emit(stake, "Batched");
    });

    it("pays the caller the accrued bounty, capped at bountyCapSun worth of UDAWG", async () => {
      const system = await deployOpen();
      const { stake, token, keeper, bob, timelock } = system;
      await aliceStakes(system, half);
      await wait(stake.connect(keeper).batch());
      const amount = 400n * SUN;
      await wait(
        stake.rent(bob.address, amount, 14n, { value: await stake.rentCost(amount, 14n) }),
      );
      const accrued = await stake.bountyAccrued();
      expect(accrued).to.be.greaterThan(0n);
      // Cap the bounty well below what accrued: the excess is never minted.
      await wait(stake.connect(timelock).setBountyCapSun(1n));
      await wait(stake.warp(12n * HOUR));
      const capTokens = (1n * (await token.totalSupply())) / (await stake.reserve());
      const before = await token.balanceOf(keeper.address);
      await wait(stake.connect(keeper).batch());
      const paid = (await token.balanceOf(keeper.address)) - before;
      expect(paid).to.equal(capTokens < accrued ? capTokens : accrued);
      expect(paid).to.be.lessThan(accrued);
      expect(await stake.bountyAccrued()).to.equal(0n);
    });

    it("queues one unfreeze slot per batch and never more than 30", async () => {
      // The node's own clock may expire an unfreeze during a slow run, which retires slots
      // early. So the test checks the queue rule on every batch instead of a fixed count:
      // a slot is added whenever there is room, and never past MAX_SLOTS.
      const system = await deployOpen();
      const { stake, locker, alice, keeper } = system;
      const staked = await aliceStakes(system, (OPENING_MINT * 80n) / 100n);
      await wait(stake.connect(keeper).batch());
      const chunk = staked / 50n;
      let blockedAtCap = false;
      for (let i = 1; i <= 45 && !blockedAtCap; i++) {
        await wait(locker.connect(alice).requestUnstake(chunk));
        await wait(stake.warp(12n * HOUR));
        const usedBefore = await stake.slotsUsed();
        const headBefore = await stake.slotHead();
        const tailBefore = await stake.slotTail();
        await wait(stake.connect(keeper).batch());
        const head = await stake.slotHead();
        const tail = await stake.slotTail();
        const used = await stake.slotsUsed();
        expect(used).to.equal(tail - head);
        expect(used).to.be.lessThanOrEqual(30n);
        // Full before the batch: a slot is added only if the batch first retired one.
        const room = usedBefore < 30n || head > headBefore;
        expect(tail - tailBefore).to.equal(room ? 1n : 0n);
        if (!room) blockedAtCap = true;
      }
      expect(blockedAtCap, "the queue never reached MAX_SLOTS").to.equal(true);
      const unfreezing = await stake.unfreezing();
      expect(unfreezing).to.be.greaterThan(0n);
      expect((await stake.slots(await stake.slotHead())).readyAt).to.be.greaterThan(0n);
      expect(await stake.reserve()).to.equal(
        (await stake.liquid()) + (await stake.frozen()) + unfreezing,
      );
    });
  });

  describe("access control", () => {
    it("exposes exactly the designed entry points: no direct freeze, delegate, unfreeze or link", async () => {
      const { interface: abi } = await ethers.getContractFactory("TronStakeV2");
      const writes = abi.fragments
        .filter((fragment) => fragment.type === "function")
        .map((fragment) => fragment as unknown as { name: string; stateMutability: string })
        .filter(
          (fragment) => fragment.stateMutability !== "view" && fragment.stateMutability !== "pure",
        )
        .map((fragment) => fragment.name)
        .sort();
      expect(writes).to.deep.equal(
        [
          "batch",
          "buy",
          "endRental",
          "open",
          "rent",
          "sell",
          "setBountyBps",
          "setBountyCapSun",
          "setLiquidFloorBps",
          "setNeverMintBps",
          "setRentBpsPerDay",
        ].sort(),
      );
    });

    it("keeps every parameter behind the timelock and inside its bound", async () => {
      const { stake, timelock, alice } = await deployOpen();
      await expect(stake.connect(alice).setLiquidFloorBps(1)).to.be.revertedWithCustomError(
        stake,
        "NotTimelock",
      );
      await expect(stake.connect(alice).setNeverMintBps(1_000)).to.be.revertedWithCustomError(
        stake,
        "NotTimelock",
      );
      await expect(stake.connect(alice).setBountyBps(1)).to.be.revertedWithCustomError(
        stake,
        "NotTimelock",
      );
      await expect(stake.connect(alice).setBountyCapSun(1n)).to.be.revertedWithCustomError(
        stake,
        "NotTimelock",
      );
      await expect(stake.connect(alice).setRentBpsPerDay(1n)).to.be.revertedWithCustomError(
        stake,
        "NotTimelock",
      );

      const t = stake.connect(timelock);
      await expect(t.setLiquidFloorBps(10_001)).to.be.revertedWithCustomError(
        stake,
        "BpsOutOfRange",
      );
      await expect(t.setNeverMintBps(999)).to.be.revertedWithCustomError(stake, "BpsOutOfRange");
      await expect(t.setNeverMintBps(10_001)).to.be.revertedWithCustomError(stake, "BpsOutOfRange");
      await expect(t.setBountyBps(201)).to.be.revertedWithCustomError(stake, "BpsOutOfRange");
      await expect(t.setRentBpsPerDay(0n)).to.be.revertedWithCustomError(stake, "ZeroAmount");

      await expect(t.setLiquidFloorBps(3_000)).to.emit(stake, "ParamSet");
      await expect(t.setNeverMintBps(1_000)).to.emit(stake, "ParamSet");
      await expect(t.setBountyBps(200)).to.emit(stake, "ParamSet");
      await expect(t.setBountyCapSun(5n * SUN)).to.emit(stake, "ParamSet");
      await expect(t.setRentBpsPerDay(25n)).to.emit(stake, "ParamSet");
      expect(await stake.liquidFloorBps()).to.equal(3_000n);
      expect(await stake.neverMintBps()).to.equal(1_000n);
      expect(await stake.bountyBps()).to.equal(200n);
      expect(await stake.bountyCapSun()).to.equal(5n * SUN);
      expect(await stake.rentBpsPerDay()).to.equal(25n);
    });

    it("counts a plain TRX transfer as a donation to the reserve, which only lifts the price", async () => {
      const { stake, alice } = await deployOpen();
      const priceBefore = await stake.price();
      await wait(alice.sendTransaction({ to: await stake.getAddress(), value: 5n * SUN }));
      expect(await stake.reserve()).to.equal(OPENING_TRX + 5n * SUN);
      expect(await stake.price()).to.be.greaterThan(priceBefore);
    });
  });
});
