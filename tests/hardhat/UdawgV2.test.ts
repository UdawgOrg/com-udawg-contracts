/** ==============================================================
 * 🧪 UdawgV2
 * ---------------------------------------------------------------
 * Token metadata, the one-time bindStake, TronStakeV2-only
 * mint/burn/creditReward, the timelocked tax, the 0.1% wallet
 * transfer tax, the fair reward index, claim(), permit, and
 * TRC-165 interface detection.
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
import { OPENING_MINT, actors, deployOpen, deployToken, ethers, tax, wait } from "./fixture.js";

const selector = (signature: string): bigint => BigInt(ethers.id(signature).slice(0, 10));

const interfaceId = (signatures: string[]): string => {
  const id = signatures.reduce((acc, signature) => acc ^ selector(signature), 0n);
  return `0x${id.toString(16).padStart(8, "0")}`;
};

describe("UdawgV2", () => {
  describe("metadata and admin", () => {
    it("is UpDawg / UDAWG with 6 decimals and a 0.1 percent tax capped at 1 percent", async () => {
      const { timelock } = await actors();
      const token = await deployToken(timelock.address);
      expect(await token.name()).to.equal("UpDawg");
      expect(await token.symbol()).to.equal("UDAWG");
      expect(await token.decimals()).to.equal(6n);
      expect(await token.taxBps()).to.equal(10n);
      expect(await token.TAX_CAP()).to.equal(100n);
      expect(await token.totalSupply()).to.equal(0n);
    });

    it("rejects a zero timelock", async () => {
      const { timelock } = await actors();
      const token = await deployToken(timelock.address);
      await expect(
        ethers.deployContract("UdawgV2", [ethers.ZeroAddress]),
      ).to.be.revertedWithCustomError(token, "ZeroAddress");
    });

    it("binds TronStakeV2 once, from the deployer only, so nobody can front-run the link", async () => {
      const { timelock, alice, bob } = await actors();
      const token = await deployToken(timelock.address);
      await expect(token.connect(alice).bindStake(bob.address)).to.be.revertedWithCustomError(
        token,
        "NotDeployer",
      );
      await expect(token.bindStake(ethers.ZeroAddress)).to.be.revertedWithCustomError(
        token,
        "ZeroAddress",
      );
      await expect(token.bindStake(bob.address)).to.emit(token, "StakeBound");
      expect(await token.stake()).to.equal(bob.address);
      await expect(token.bindStake(alice.address)).to.be.revertedWithCustomError(
        token,
        "StakeAlreadyBound",
      );
    });

    it("lets only the bound stake contract mint, burn and credit rewards", async () => {
      const { alice } = await actors();
      const { token } = await deployOpen();
      await expect(token.connect(alice).mint(alice.address, 1n)).to.be.revertedWithCustomError(
        token,
        "NotStake",
      );
      await expect(
        token.connect(alice)["burn(address,uint256)"](alice.address, 1n),
      ).to.be.revertedWithCustomError(token, "NotStake");
      await expect(token.connect(alice).creditReward(1n)).to.be.revertedWithCustomError(
        token,
        "NotStake",
      );
    });

    it("changes the tax only through the timelock, never above TAX_CAP", async () => {
      const { token, timelock, alice } = await deployOpen();
      await expect(token.connect(alice).setTaxBps(5)).to.be.revertedWithCustomError(
        token,
        "NotTimelock",
      );
      await expect(token.connect(timelock).setTaxBps(101)).to.be.revertedWithCustomError(
        token,
        "TaxTooHigh",
      );
      await expect(token.connect(timelock).setTaxBps(100))
        .to.emit(token, "TaxBpsSet")
        .withArgs(100n);
      expect(await token.taxBps()).to.equal(100n);
      await wait(token.connect(timelock).setTaxBps(0));
      expect(await token.taxBps()).to.equal(0n);
    });
  });

  describe("tax and rewards", () => {
    it("withholds 0.1 percent of a wallet transfer into the reward pool", async () => {
      const { token, deployer, alice } = await deployOpen();
      const amount = 100_000_000n;
      const poolBefore = await token.rewardPool();
      await wait(token.transfer(alice.address, amount));
      expect(await token.balanceOf(alice.address)).to.equal(amount - tax(amount));
      expect(await token.rewardPool()).to.equal(poolBefore + tax(amount));
      expect(await token.balanceOf(await token.getAddress())).to.equal(await token.rewardPool());
      expect(await token.balanceOf(deployer.address)).to.equal(
        OPENING_MINT - tax(OPENING_MINT) - amount,
      );
    });

    it("charges the gross amount to the allowance on transferFrom", async () => {
      const { token, deployer, alice, bob } = await deployOpen();
      const amount = 50_000_000n;
      await wait(token.approve(alice.address, amount));
      await wait(token.connect(alice).transferFrom(deployer.address, bob.address, amount));
      expect(await token.allowance(deployer.address, alice.address)).to.equal(0n);
      expect(await token.balanceOf(bob.address)).to.equal(amount - tax(amount));
    });

    it("rejects a wallet transfer to the token contract itself", async () => {
      const { token } = await deployOpen();
      await expect(token.transfer(await token.getAddress(), 1_000n)).to.be.revertedWithCustomError(
        token,
        "TRC20InvalidReceiver",
      );
    });

    it("pays equal rewards to equal balances, and the pool never earns from itself", async () => {
      const { token, alice, bob, carol } = await deployOpen();
      const share = 10_000_000_000n;
      await wait(token.transfer(alice.address, share));
      await wait(token.transfer(bob.address, share));
      const aliceStart = await token.earned(alice.address);
      const bobStart = await token.earned(bob.address);
      // A third party's transfer creates tax that alice and bob share by balance.
      await wait(token.transfer(carol.address, 1_000_000_000n));
      const aliceGain = (await token.earned(alice.address)) - aliceStart;
      const bobGain = (await token.earned(bob.address)) - bobStart;
      expect(aliceGain).to.be.greaterThan(0n);
      const aliceBal = await token.balanceOf(alice.address);
      const bobBal = await token.balanceOf(bob.address);
      // Gains are proportional to balance within rounding.
      expect(aliceGain * bobBal - bobGain * aliceBal).to.be.lessThanOrEqual(aliceBal + bobBal);
      expect(await token.earned(await token.getAddress())).to.equal(0n);
    });

    it("pays the settled reward on claim() and reverts when nothing is owed", async () => {
      const { token, deployer, alice } = await deployOpen();
      await wait(token.transfer(alice.address, 1_000_000_000n));
      const owed = await token.earned(deployer.address);
      expect(owed).to.be.greaterThan(0n);
      const before = await token.balanceOf(deployer.address);
      const pool = await token.rewardPool();
      await expect(token.claim()).to.emit(token, "RewardClaimed");
      expect(await token.balanceOf(deployer.address)).to.equal(before + owed);
      expect(await token.rewardPool()).to.equal(pool - owed);
      expect(await token.earned(deployer.address)).to.equal(0n);
      const { carol } = await actors();
      await expect(token.connect(carol).claim()).to.be.revertedWithCustomError(
        token,
        "NothingToClaim",
      );
    });

    it("never pays out more than the pool holds", async () => {
      const { token, deployer, alice, bob } = await deployOpen();
      for (const to of [alice, bob, alice, bob])
        await wait(token.transfer(to.address, 3_333_333_333n));
      for (const who of [deployer, alice, bob]) {
        if ((await token.earned(who.address)) > 0n) await wait(token.connect(who).claim());
      }
      const held = await token.balanceOf(await token.getAddress());
      expect(held).to.be.greaterThanOrEqual(await token.rewardPool());
    });
  });

  describe("holder burn (TRC20Burnable)", () => {
    it("lets a holder burn their own tokens untaxed, which lifts the price", async () => {
      const { token, stake, deployer } = await deployOpen();
      const amount = 1_000_000_000n;
      const supply = await token.totalSupply();
      const priceBefore = await stake.price();
      const pool = await token.rewardPool();
      await wait(token["burn(uint256)"](amount));
      expect(await token.totalSupply()).to.equal(supply - amount);
      expect(await token.rewardPool()).to.equal(pool);
      expect(await token.balanceOf(deployer.address)).to.equal(
        OPENING_MINT - tax(OPENING_MINT) - amount,
      );
      expect(await stake.price()).to.be.greaterThan(priceBefore);
    });

    it("burns from another holder only within the allowance", async () => {
      const { token, deployer, alice } = await deployOpen();
      await expect(
        token.connect(alice).burnFrom(deployer.address, 1n),
      ).to.be.revertedWithCustomError(token, "TRC20InsufficientAllowance");
      await wait(token.approve(alice.address, 500n));
      await wait(token.connect(alice).burnFrom(deployer.address, 500n));
      expect(await token.allowance(deployer.address, alice.address)).to.equal(0n);
    });
  });

  describe("permit and interfaces", () => {
    it("approves with a TIP-712 permit signature and bumps the nonce", async () => {
      const { token, deployer, alice } = await deployOpen();
      const domain = await token.eip712Domain();
      const value = 123_456n;
      const deadline = BigInt(Math.floor(Date.now() / 1000) + 3600);
      const nonce = await token.nonces(deployer.address);
      const signature = await deployer.signTypedData(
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
        { owner: deployer.address, spender: alice.address, value, nonce, deadline },
      );
      const { v, r, s } = ethers.Signature.from(signature);
      await wait(
        token.connect(alice).permit(deployer.address, alice.address, value, deadline, v, r, s),
      );
      expect(await token.allowance(deployer.address, alice.address)).to.equal(value);
      expect(await token.nonces(deployer.address)).to.equal(nonce + 1n);
    });

    it("reports TRC-165, TRC-20, metadata, permit, TRC-5267 and its own interfaces", async () => {
      const { token } = await deployOpen();
      const ids = {
        trc165: interfaceId(["supportsInterface(bytes4)"]),
        trc20: interfaceId([
          "totalSupply()",
          "balanceOf(address)",
          "transfer(address,uint256)",
          "allowance(address,address)",
          "approve(address,uint256)",
          "transferFrom(address,address,uint256)",
        ]),
        metadata: interfaceId(["name()", "symbol()", "decimals()"]),
        permit: interfaceId([
          "permit(address,address,uint256,uint256,uint8,bytes32,bytes32)",
          "nonces(address)",
          "DOMAIN_SEPARATOR()",
        ]),
        trc5267: interfaceId(["eip712Domain()"]),
        rewards: interfaceId(["rewardPerToken()", "rewardPool()", "earned(address)", "claim()"]),
        udawgV2: interfaceId([
          "taxBps()",
          "stake()",
          "bindStake(address)",
          "setTaxBps(uint16)",
          "mint(address,uint256)",
          "burn(address,uint256)",
          "creditReward(uint256)",
        ]),
      };
      for (const id of Object.values(ids)) expect(await token.supportsInterface(id)).to.equal(true);
      expect(await token.supportsInterface("0xffffffff")).to.equal(false);
      expect(await token.supportsInterface("0x12345678")).to.equal(false);
    });
  });
});
