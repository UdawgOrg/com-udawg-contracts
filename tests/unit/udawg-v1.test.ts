/** ==============================================================
 * 🧪 UDAWG v1 package functions
 * ---------------------------------------------------------------
 * Fee tiers at every boundary, the reward pool cap, input guards,
 * and the v1 reads and builders against a fake TronWeb. The exact
 * on-chain match is proven in tests/hardhat-v1/UdawgV1.test.ts.
 *
 * HOW TO RUN:
 *   npm run vitest:run
 *
 * ---------------------------------------------------------------
 * Copyright 2026 Astitv Singh <https://github.com/astitvsingh>.
 * Author: Astitv Singh <https://github.com/astitvsingh>
 * SPDX-License-Identifier: Apache-2.0
 * ============================================================== */

import { describe, expect, it } from "vitest";
import * as api from "../../src/index.js";
import type { TronParameter, TronWebLike } from "../../src/index.js";

const V1 = "TFLBD1LgA9aqeJqiiUnHAd9q3CUpqvop3k";
const TRX = 1_000_000n;
const word = (value: bigint): string => value.toString(16).padStart(64, "0");

interface Call {
  contract: string;
  method: string;
  options: { callValue?: number };
  parameter: TronParameter[];
}

const fake = (answers: Record<string, bigint>): { tronWeb: TronWebLike; calls: Call[] } => {
  const calls: Call[] = [];
  const tronWeb: TronWebLike = {
    transactionBuilder: {
      triggerConstantContract: (contract, method, options, parameter) => {
        calls.push({ contract, method, options, parameter });
        const value = answers[method];
        return Promise.resolve(
          value === undefined
            ? { result: { result: false, message: "REVERT" } }
            : { result: { result: true }, constant_result: [word(value)] },
        );
      },
      triggerSmartContract: (contract, method, options, parameter) => {
        calls.push({ contract, method, options, parameter });
        return Promise.resolve({ result: { result: true }, transaction: { txID: "unsigned" } });
      },
    },
  };
  return { tronWeb, calls };
};

describe("udawgV1FeeTier", () => {
  it("steps down one tier at each power of ten, as _calibrateFees", () => {
    expect(api.udawgV1FeeTier(0n)).toEqual({ buyFee: 100n, sellFee: 1000n });
    expect(api.udawgV1FeeTier(TRX - 1n)).toEqual({ buyFee: 100n, sellFee: 1000n });
    expect(api.udawgV1FeeTier(TRX)).toEqual({ buyFee: 90n, sellFee: 900n });
    expect(api.udawgV1FeeTier(100n * TRX)).toEqual({ buyFee: 70n, sellFee: 700n });
    expect(api.udawgV1FeeTier(16_429n * TRX)).toEqual({ buyFee: 50n, sellFee: 500n });
    expect(api.udawgV1FeeTier(100_000_000n * TRX)).toEqual({ buyFee: 10n, sellFee: 100n });
    expect(api.udawgV1FeeTier(1_000_000_000n * TRX - 1n)).toEqual({ buyFee: 10n, sellFee: 100n });
    expect(api.udawgV1FeeTier(1_000_000_000n * TRX)).toEqual({ buyFee: 9n, sellFee: 90n });
    expect(() => api.udawgV1FeeTier(-1n)).toThrow(RangeError);
  });
});

describe("udawgV1PendingReward", () => {
  const state = { hodlSupply: 1_000n * TRX, totalSupply: 10_000n * TRX, claimPeriod: 86_400n };

  it("gives nothing on a first touch and refuses time going backwards", () => {
    expect(api.udawgV1PendingReward(state, { balance: TRX, prevClaim: 0n }, 5n)).toEqual({
      fromPool: 0n,
      inflation: 0n,
      minted: 0n,
    });
    expect(() => api.udawgV1PendingReward(state, { balance: TRX, prevClaim: 10n }, 9n)).toThrow(
      RangeError,
    );
  });

  it("pays balance share x time share of the pool, plus 0.01% inflation", () => {
    // 10% of supply held for a full period earns 10% of the pool.
    const reward = api.udawgV1PendingReward(
      state,
      { balance: 1_000n * TRX, prevClaim: 1n },
      86_401n,
    );
    expect(reward.fromPool).toBe(100n * TRX);
    expect(reward.inflation).toBe(10_000n);
    expect(reward.minted).toBe(100n * TRX + 10_000n);
    expect(
      api.udawgV1SupplyAfterClaim(state, { balance: 1_000n * TRX, prevClaim: 1n }, 86_401n),
    ).toBe(state.totalSupply + 10_000n);
  });

  it("caps the payout at the pool but keeps inflation on the uncapped reward", () => {
    const reward = api.udawgV1PendingReward(
      state,
      { balance: 10_000n * TRX, prevClaim: 1n },
      1n + 86_400n * 20n,
    );
    expect(reward.fromPool).toBe(state.hodlSupply);
    expect(reward.inflation).toBe((20_000n * TRX) / 10_000n);
  });
});

describe("udawgV1QuoteBuy / udawgV1QuoteSell / udawgV1ExchangeValue", () => {
  const state = {
    reserve: 1_000n * TRX,
    totalSupply: 1_000_000n * TRX,
    buyFee: 60n,
    sellFee: 600n,
  };

  it("adds the 1% bonus only on exact multiples of 108 TRX", () => {
    const plain = api.udawgV1QuoteBuy(state, 100n * TRX);
    expect(plain).toEqual({ out: 99_400n * TRX, tax: 600n * TRX });
    const bonus = api.udawgV1QuoteBuy(state, 108n * TRX);
    const weight = 108_000n * TRX;
    const tax = (weight * 60n) / 10_000n;
    expect(bonus).toEqual({ out: ((weight - tax) * 101n) / 100n, tax });
  });

  it("burns the sold amount less fees against the reserve", () => {
    const quote = api.udawgV1QuoteSell(state, 100_000n * TRX);
    expect(quote.tax).toBe(6_000n * TRX);
    expect(quote.out).toBe(
      1_000n * TRX - ((1_000_000n - 94_000n) * TRX * 1_000n * TRX) / (1_000_000n * TRX),
    );
    expect(() => api.udawgV1QuoteSell(state, 2_000_000n * TRX)).toThrow(RangeError);
  });

  it("guards empty reserves and negative inputs", () => {
    expect(() => api.udawgV1QuoteBuy({ ...state, reserve: 0n }, TRX)).toThrow(RangeError);
    expect(() => api.udawgV1QuoteBuy(state, -1n)).toThrow(RangeError);
    expect(() => api.udawgV1QuoteSell(state, -1n)).toThrow(RangeError);
    expect(() => api.udawgV1ExchangeValue({ ...state, reserve: 0n }, TRX)).toThrow(RangeError);
    expect(api.udawgV1ExchangeValue(state, TRX)).toBe(1_000n * TRX);
  });

  it("stays exact past 2^53 at live-sized supplies", () => {
    const live = {
      reserve: 16_429n * TRX,
      totalSupply: 195_593_126_200_372_586_360_060_843n,
      buyFee: 50n,
    };
    const { out, tax } = api.udawgV1QuoteBuy(live, 108n * TRX);
    expect(out > BigInt(Number.MAX_SAFE_INTEGER)).toBe(true);
    expect(tax > 0n).toBe(true);
  });
});

describe("v1 reads and builders", () => {
  it("reads the v1 market state and an account from the live address", async () => {
    const { tronWeb, calls } = fake({
      "reserve()": 16_429n * TRX,
      "totalSupply()": 2n ** 80n,
      "circulatingSupply()": 2n ** 79n,
      "hodlSupply()": 2n ** 79n,
      "buyFees()": 50n,
      "sellFees()": 500n,
      "claimPeriod()": 86_400n,
      "balanceOf(address)": 7n,
      "prevClaimOf(address)": 1_664_617_827n,
      "exchangeValue(uint256)": 42n,
    });
    expect(await api.readUdawgV1State(tronWeb, "mainnet")).toEqual({
      reserve: 16_429n * TRX,
      totalSupply: 2n ** 80n,
      circulatingSupply: 2n ** 79n,
      hodlSupply: 2n ** 79n,
      buyFee: 50n,
      sellFee: 500n,
      claimPeriod: 86_400n,
    });
    expect(await api.readUdawgV1Account(tronWeb, "mainnet", "TAlice")).toEqual({
      balance: 7n,
      prevClaim: 1_664_617_827n,
    });
    expect(await api.readUdawgV1ExchangeValue(tronWeb, "mainnet", TRX)).toBe(42n);
    expect(new Set(calls.map((call) => call.contract))).toEqual(new Set([V1]));
  });

  it("reads the Shasta copy of UDAWG v1 from the book (D25)", () => {
    expect(api.addressBook("shasta").contracts.UdawgV1).toBe("TBLUAJ22D6TagPUXjqi5UmqEYx9RdfkiAX");
    expect(api.addressBook("shasta").contracts.UdawgV2).toBeNull();
  });

  it("builds every v1 write, attaching TRX only to buy", async () => {
    const { tronWeb, calls } = fake({});
    await api.buildUdawgV1Buy(tronWeb, "mainnet", "TA", 108n * TRX);
    await api.buildUdawgV1Sell(tronWeb, "mainnet", "TA", 2n ** 70n);
    await api.buildUdawgV1ClaimReward(tronWeb, "mainnet", "TA");
    await api.buildUdawgV1DonateReward(tronWeb, "mainnet", "TA", 1n);
    await api.buildUdawgV1Burn(tronWeb, "mainnet", "TA", 1n);
    await api.buildUdawgV1AirDropClaim(tronWeb, "mainnet", "TA");
    await api.buildUdawgV1Transfer(tronWeb, "mainnet", "TA", "TB", 1n);
    await api.buildUdawgV1Approve(tronWeb, "mainnet", "TA", "TB", 1n);
    expect(calls.map((call) => call.method)).toEqual([
      "buy()",
      "sell(uint256)",
      "claimReward()",
      "donateReward(uint256)",
      "burn(uint256)",
      "airDropClaim()",
      "transfer(address,uint256)",
      "approve(address,uint256)",
    ]);
    expect(calls[0]?.options).toEqual({ callValue: 108_000_000 });
    expect(calls.slice(1).every((call) => Object.keys(call.options).length === 0)).toBe(true);
    expect(calls[1]?.parameter).toEqual([{ type: "uint256", value: (2n ** 70n).toString() }]);
    expect(new Set(calls.map((call) => call.contract))).toEqual(new Set([V1]));
  });
});
