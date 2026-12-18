/** ==============================================================
 * 🧪 Reads and builders
 * ---------------------------------------------------------------
 * Reads decode uint256 words to bigint without a Number in
 * between. Builders pass every amount as a decimal string and
 * attach TRX only through toCallValue. Runs against a fake
 * TronWeb and a mocked address book.
 *
 * HOW TO RUN:
 *   npm run vitest:run
 *
 * ---------------------------------------------------------------
 * Copyright 2026 Astitv Singh <https://github.com/astitvsingh>.
 * Author: Astitv Singh <https://github.com/astitvsingh>
 * SPDX-License-Identifier: Apache-2.0
 * ============================================================== */

import { describe, expect, it, vi } from "vitest";
import type { TronParameter, TronWebLike } from "../../src/index.js";

vi.mock("../../src/abi/deployments.js", () => ({
  deployments: {
    mainnet: {
      network: "mainnet",
      chainId: "0x2b6653dc",
      contracts: {
        UdawgV1: "TFLBD1LgA9aqeJqiiUnHAd9q3CUpqvop3k",
        UdawgV2: "TToken",
        TronStakeV2: "TStake",
        TRC20Stakeable: "TLocker",
      },
      migrations: [],
    },
    shasta: {
      network: "shasta",
      chainId: "0x94a9059e",
      contracts: { UdawgV1: null, UdawgV2: null, TronStakeV2: null, TRC20Stakeable: null },
      migrations: [],
    },
  },
}));

const api = await import("../../src/index.js");

const word = (value: bigint): string => value.toString(16).padStart(64, "0");

interface Call {
  contract: string;
  method: string;
  options: { callValue?: number };
  parameter: TronParameter[];
  from?: string | undefined;
}

const fake = (
  answers: Record<string, string>,
  ok = true,
): { tronWeb: TronWebLike; calls: Call[] } => {
  const calls: Call[] = [];
  const tronWeb: TronWebLike = {
    transactionBuilder: {
      triggerConstantContract: (contract, method, options, parameter, from) => {
        calls.push({ contract, method, options, parameter, from });
        const hex = answers[method];
        return Promise.resolve(
          hex === undefined
            ? { result: { result: false, message: "REVERT" } }
            : { result: { result: true }, constant_result: [hex] },
        );
      },
      triggerSmartContract: (contract, method, options, parameter, from) => {
        calls.push({ contract, method, options, parameter, from });
        return Promise.resolve(
          ok
            ? { result: { result: true }, transaction: { txID: "unsigned" } }
            : { result: { message: "nope" }, transaction: null },
        );
      },
    },
  };
  return { tronWeb, calls };
};

describe("reads", () => {
  it("decodes words above 2^53 exactly", () => {
    const big = 240_000_000_000_000_000_000_000_123n;
    expect(api.decodeWords("x()", word(big) + word(7n), 2)).toEqual([big, 7n]);
    expect(() => api.decodeWords("x()", "00", 1)).toThrow(api.ContractCallError);
    expect(() => api.decodeWords("x()", "zz".repeat(32), 1)).toThrow(api.ContractCallError);
  });

  it("reads the Proof of Reserve views from TronStakeV2", async () => {
    const { tronWeb, calls } = fake({
      "reserve()": word(1_000_000_000n),
      "liquid()": word(600_000_000n),
      "frozen()": word(400_000_000n),
      "delegated()": word(100_000_000n),
      "unfreezing()": word(0n),
      "price()": word(1_000_000_000_000_000n),
      "freezeTarget()": word(400_000_000n),
    });
    const snapshot = await api.readReserve(tronWeb, "mainnet");
    expect(snapshot).toEqual({
      reserve: 1_000_000_000n,
      liquid: 600_000_000n,
      frozen: 400_000_000n,
      delegated: 100_000_000n,
      unfreezing: 0n,
      price: 1_000_000_000_000_000n,
      freezeTarget: 400_000_000n,
    });
    expect(new Set(calls.map((call) => call.contract))).toEqual(new Set(["TStake"]));
  });

  it("quotes a buy and reads a stake position", async () => {
    const { tronWeb, calls } = fake({
      "quoteBuy(uint256)": word(999n) + word(1n),
      "stakedOf(address)": word(5n),
      "earned(address)": word(6n),
      "unstakeCount(address)": word(2n),
    });
    expect(await api.quoteBuy(tronWeb, "mainnet", 10_000_000n)).toEqual({ out: 999n, tax: 1n });
    expect(calls[0]?.parameter).toEqual([{ type: "uint256", value: "10000000" }]);
    expect(await api.readStake(tronWeb, "mainnet", "TAlice")).toEqual({
      staked: 5n,
      earned: 6n,
      unstakeCount: 2n,
    });
  });

  it("surfaces a refused call as ContractCallError and an undeployed contract as NotDeployedError", async () => {
    const { tronWeb } = fake({});
    await expect(api.readBalance(tronWeb, "mainnet", "TAlice")).rejects.toThrow(
      api.ContractCallError,
    );
    await expect(api.readReserve(tronWeb, "shasta")).rejects.toThrow(api.NotDeployedError);
  });
});

describe("builders", () => {
  it("attaches TRX to buy through toCallValue and passes minOut as a string", async () => {
    const { tronWeb, calls } = fake({});
    const tx = await api.buildBuy(tronWeb, "mainnet", "TAlice", 25_000_000n, 2n ** 70n);
    expect(tx).toEqual({ txID: "unsigned" });
    expect(calls[0]).toEqual({
      contract: "TStake",
      method: "buy(uint256)",
      options: { callValue: 25_000_000 },
      parameter: [{ type: "uint256", value: (2n ** 70n).toString() }],
      from: "TAlice",
    });
  });

  it("refuses an attached TRX amount TronWeb cannot represent", async () => {
    const { tronWeb } = fake({});
    await expect(api.buildBuy(tronWeb, "mainnet", "TAlice", 2n ** 60n, 0n)).rejects.toThrow(
      RangeError,
    );
  });

  it("targets the right contract and signature for each call", async () => {
    const { tronWeb, calls } = fake({});
    await api.buildSell(tronWeb, "mainnet", "TA", 1n, 2n);
    await api.buildRent(tronWeb, "mainnet", "TA", "TB", 10_000_000n, 3n, 30_000n);
    await api.buildBatch(tronWeb, "mainnet", "TA");
    await api.buildApprove(tronWeb, "mainnet", "TA", "TLocker", 9n);
    await api.buildBurn(tronWeb, "mainnet", "TA", 4n);
    await api.buildStake(tronWeb, "mainnet", "TA", 9n);
    await api.buildStakeWithPermit(tronWeb, "mainnet", "TA", 9n, 100n, {
      v: 27,
      r: `0x${"11".repeat(32)}`,
      s: `0x${"22".repeat(32)}`,
    });
    await api.buildRequestUnstake(tronWeb, "mainnet", "TA", 9n);
    await api.buildClaimUnstake(tronWeb, "mainnet", "TA", 0n);
    await api.buildClaimRewards(tronWeb, "mainnet", "TA");
    await api.buildHarvest(tronWeb, "mainnet", "TA");
    expect(calls.map((call) => `${call.contract}.${call.method}`)).toEqual([
      "TStake.sell(uint256,uint256)",
      "TStake.rent(address,uint256,uint256)",
      "TStake.batch()",
      "TToken.approve(address,uint256)",
      "TToken.burn(uint256)",
      "TLocker.stake(uint256)",
      "TLocker.stakeWithPermit(uint256,uint256,uint8,bytes32,bytes32)",
      "TLocker.requestUnstake(uint256)",
      "TLocker.claimUnstake(uint256)",
      "TLocker.claimRewards()",
      "TLocker.harvest()",
    ]);
    expect(calls[1]?.options).toEqual({ callValue: 30_000 });
    expect(calls[2]?.options).toEqual({});
  });

  it("rejects a bad permit v and a refused build", async () => {
    const { tronWeb } = fake({});
    expect(() =>
      api.buildStakeWithPermit(tronWeb, "mainnet", "TA", 1n, 1n, { v: 300, r: "0x", s: "0x" }),
    ).toThrow(RangeError);
    const refused = fake({}, false);
    await expect(api.buildBatch(refused.tronWeb, "mainnet", "TA")).rejects.toThrow(
      api.ContractCallError,
    );
  });
});
