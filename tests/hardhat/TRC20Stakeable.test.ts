/** ==============================================================
 * 🧪 TRC20Stakeable
 * ---------------------------------------------------------------
 * The generic one-TRC20 locker: stake credits what arrived,
 * stakeWithPermit in one transaction, the 15-day unstake that
 * returns principal and rewards together, pro-rata rewards,
 * harvest() of the token's own holder reward, and no payable
 * entry point.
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
import type { HardhatEthersSigner } from "@nomicfoundation/hardhat-ethers/signers.js";
import type { MockTRC20, TRC20StakeableClock } from "../../types/typechain/index.js";
import {
  DAY,
  SUN,
  actors,
  deployLocker,
  deployMock,
  deployOpen,
  ethers,
  tax,
  wait,
} from "./fixture.js";

interface MockSystem {
  asset: MockTRC20;
  locker: TRC20StakeableClock;
  alice: HardhatEthersSigner;
  bob: HardhatEthersSigner;
  carol: HardhatEthersSigner;
}

const AMOUNT = 1_000_000n;

const mockSystem = async (): Promise<MockSystem> => {
  const { alice, bob, carol } = await actors();
  const asset = await deployMock();
  const locker = await deployLocker(await asset.getAddress());
  for (const who of [alice, bob]) {
    await wait(asset.mint(who.address, 10n * AMOUNT));
    await wait(asset.connect(who).approve(await locker.getAddress(), 10n * AMOUNT));
  }
  return { asset, locker, alice, bob, carol };
};

const permitSignature = async (
  asset: MockTRC20,
  owner: HardhatEthersSigner,
  spender: string,
  value: bigint,
  deadline: bigint,
): Promise<{ v: number; r: string; s: string }> => {
  const domain = await asset.eip712Domain();
  const signature = await owner.signTypedData(
    {
      name: domain.name,
      version: domain.version,
      chainId: domain.chainId,
      verifyingContract: domain.verifyingContract,
    },
    {
      Permit: [
        { name: "owner", type: "address" },
        { name: "spender", type: "address" },
        { name: "value", type: "uint256" },
        { name: "nonce", type: "uint256" },
        { name: "deadline", type: "uint256" },
      ],
    },
    { owner: owner.address, spender, value, nonce: await asset.nonces(owner.address), deadline },
  );
  const { v, r, s } = ethers.Signature.from(signature);
  return { v, r, s };
};

describe("TRC20Stakeable", () => {
  it("locks one TRC20 set at deploy, with a 15-day unstake delay", async () => {
    const { asset, locker } = await mockSystem();
    expect(await locker.asset()).to.equal(await asset.getAddress());
    expect(await locker.UNSTAKE_DELAY()).to.equal(15n * DAY);
    expect(await locker.stakedSupply()).to.equal(0n);
    await expect(
      ethers.deployContract("TRC20Stakeable", [ethers.ZeroAddress]),
    ).to.be.revertedWithCustomError(locker, "ZeroAddress");
  });

  it("has no payable entry point, so a call carrying TRX reverts", async () => {
    const { locker, alice } = await mockSystem();
    const data = locker.interface.encodeFunctionData("stake", [AMOUNT]);
    await expect(alice.sendTransaction({ to: await locker.getAddress(), data, value: SUN })).to.be
      .reverted;
  });

  it("stakes, reports stakedSupply, and rejects zero", async () => {
    const { locker, asset, alice, bob } = await mockSystem();
    await expect(locker.connect(alice).stake(AMOUNT))
      .to.emit(locker, "Staked")
      .withArgs(alice.address, AMOUNT);
    await wait(locker.connect(bob).stake(2n * AMOUNT));
    expect(await locker.stakedOf(alice.address)).to.equal(AMOUNT);
    expect(await locker.stakedSupply()).to.equal(3n * AMOUNT);
    expect(await asset.balanceOf(await locker.getAddress())).to.equal(3n * AMOUNT);
    await expect(locker.connect(alice).stake(0n)).to.be.revertedWithCustomError(
      locker,
      "ZeroAmount",
    );
  });

  it("stops earning at once on requestUnstake and returns principal plus rewards after 15 days", async () => {
    const { locker, asset, alice, bob } = await mockSystem();
    await wait(locker.connect(alice).stake(AMOUNT));
    await wait(locker.connect(bob).stake(AMOUNT));
    await expect(locker.connect(alice).requestUnstake(2n * AMOUNT)).to.be.revertedWithCustomError(
      locker,
      "InsufficientStake",
    );
    await expect(locker.connect(alice).requestUnstake(0n)).to.be.revertedWithCustomError(
      locker,
      "ZeroAmount",
    );
    // A reward arrives while both are staked: they split it.
    await wait(asset.mint(await locker.getAddress(), 200n));
    await expect(locker.connect(alice).requestUnstake(AMOUNT)).to.emit(locker, "UnstakeRequested");
    expect(await locker.stakedSupply()).to.equal(AMOUNT);
    expect(await locker.pendingSupply()).to.equal(AMOUNT);
    expect(await locker.unstakeCount(alice.address)).to.equal(1n);
    // A later reward goes to bob only.
    await wait(asset.mint(await locker.getAddress(), 300n));
    expect(await locker.earned(alice.address)).to.equal(100n);
    expect(await locker.earned(bob.address)).to.equal(400n);

    await expect(locker.connect(alice).claimUnstake(0n)).to.be.revertedWithCustomError(
      locker,
      "NotReady",
    );
    await wait(locker.warp(15n * DAY - 60n));
    await expect(locker.connect(alice).claimUnstake(0n)).to.be.revertedWithCustomError(
      locker,
      "NotReady",
    );
    await wait(locker.warp(60n));
    const before = await asset.balanceOf(alice.address);
    await expect(locker.connect(alice).claimUnstake(0n))
      .to.emit(locker, "UnstakeClaimed")
      .withArgs(alice.address, 0n, AMOUNT);
    expect((await asset.balanceOf(alice.address)) - before).to.equal(AMOUNT + 100n);
    expect(await locker.pendingSupply()).to.equal(0n);
    await expect(locker.connect(alice).claimUnstake(0n)).to.be.revertedWithCustomError(
      locker,
      "AlreadyClaimed",
    );
    await expect(locker.connect(alice).claimUnstake(1n)).to.be.revertedWithCustomError(
      locker,
      "UnknownUnstake",
    );
  });

  it("pays rewards at any time with claimRewards and reverts when nothing is owed", async () => {
    const { locker, asset, alice, carol } = await mockSystem();
    await wait(locker.connect(alice).stake(AMOUNT));
    await wait(asset.mint(await locker.getAddress(), 777n));
    const before = await asset.balanceOf(alice.address);
    await expect(locker.connect(alice).claimRewards())
      .to.emit(locker, "RewardClaimed")
      .withArgs(alice.address, 777n);
    expect((await asset.balanceOf(alice.address)) - before).to.equal(777n);
    expect(await locker.stakedOf(alice.address)).to.equal(AMOUNT);
    await expect(locker.connect(carol).claimRewards()).to.be.revertedWithCustomError(
      locker,
      "NothingToClaim",
    );
  });

  it("stakes with a TIP-2612 permit in one transaction, and survives a front-run permit", async () => {
    const { asset, alice, carol } = await mockSystem();
    const locker = await deployLocker(await asset.getAddress());
    const spender = await locker.getAddress();
    const deadline = BigInt(Math.floor(Date.now() / 1000) + 3600);
    const first = await permitSignature(asset, alice, spender, AMOUNT, deadline);
    await wait(locker.connect(alice).stakeWithPermit(AMOUNT, deadline, first.v, first.r, first.s));
    expect(await locker.stakedOf(alice.address)).to.equal(AMOUNT);

    // Someone submits alice's next permit first. Her stakeWithPermit still succeeds on the allowance.
    const second = await permitSignature(asset, alice, spender, AMOUNT, deadline);
    await wait(
      asset
        .connect(carol)
        .permit(alice.address, spender, AMOUNT, deadline, second.v, second.r, second.s),
    );
    await wait(
      locker.connect(alice).stakeWithPermit(AMOUNT, deadline, second.v, second.r, second.s),
    );
    expect(await locker.stakedOf(alice.address)).to.equal(2n * AMOUNT);
  });

  describe("with UdawgV2 as the asset", () => {
    it("credits what arrived after the 0.1 percent tax and pays the tax again on the way out", async () => {
      const { token, locker, alice } = await deployOpen();
      const amount = 1_000_000_000n;
      await wait(token.transfer(alice.address, amount));
      const held = await token.balanceOf(alice.address);
      await wait(token.connect(alice).approve(await locker.getAddress(), held));
      await wait(locker.connect(alice).stake(held));
      expect(await locker.stakedOf(alice.address)).to.equal(held - tax(held));
      const staked = await locker.stakedOf(alice.address);
      await wait(locker.connect(alice).requestUnstake(staked));
      await wait(locker.warp(15n * DAY));
      const before = await token.balanceOf(alice.address);
      const reward = await locker.earned(alice.address);
      await wait(locker.connect(alice).claimUnstake(0n));
      const out = staked + reward;
      expect((await token.balanceOf(alice.address)) - before).to.equal(out - tax(out));
    });

    it("harvests the locker's own holder reward and shares it with stakers", async () => {
      const { token, locker, alice, bob } = await deployOpen();
      await wait(token.transfer(alice.address, 100_000_000_000n));
      const held = await token.balanceOf(alice.address);
      await wait(token.connect(alice).approve(await locker.getAddress(), held));
      await wait(locker.connect(alice).stake(held));
      // Tax from other transfers accrues to the locker as a UdawgV2 holder.
      await wait(token.transfer(bob.address, 50_000_000_000n));
      const lockerReward = await token.earned(await locker.getAddress());
      expect(lockerReward).to.be.greaterThan(0n);
      const before = await locker.earned(alice.address);
      await expect(locker.harvest()).to.emit(locker, "RewardsSynced");
      expect((await locker.earned(alice.address)) - before).to.be.greaterThanOrEqual(
        lockerReward - 1n,
      );
      expect(await token.earned(await locker.getAddress())).to.equal(0n);
    });

    it("never calls TronStakeV2 and has no admin entry point", async () => {
      const { interface: abi } = await ethers.getContractFactory("TRC20Stakeable");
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
          "claimRewards",
          "claimUnstake",
          "harvest",
          "requestUnstake",
          "stake",
          "stakeWithPermit",
        ].sort(),
      );
    });
  });
});
