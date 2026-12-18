/** ==============================================================
 * 🧪 Proposal sign and broadcast
 * ---------------------------------------------------------------
 * Building transactions from proposal steps (placeholders, the
 * bytecode check, argument types), merging signatures from
 * TronLink, the weight check, and broadcasting in order with a
 * resume, all against stand-ins for TronWeb.
 *
 * HOW TO RUN:
 *   npm run vitest:run
 *
 * ---------------------------------------------------------------
 * Copyright 2026 Astitv Singh <https://github.com/astitvsingh>.
 * SPDX-License-Identifier: Apache-2.0
 * ============================================================== */

import { describe, expect, it, vi } from "vitest";
import { broadcastProposal, type BroadcastNode } from "../../scripts/proposal/broadcast.js";
import {
  buildTransactions,
  resolveAddress,
  signatureTypes,
  typedValue,
} from "../../scripts/proposal/build.js";
import { assertEnoughWeight, mergeSigned } from "../../scripts/proposal/signatures.js";
import { bytecodeSha256 } from "../../scripts/migrate/bytecode.js";
import type {
  BuilderNode,
  FileStep,
  ProposalFile,
  ProposalTransaction,
  SignWeight,
  TronTransaction,
} from "../../scripts/proposal/types.js";

const FROM = "TFLBD1LgA9aqeJqiiUnHAd9q3CUpqvop3k";
const STAKE = "TWKUfeAWJTsXjhoQx4p3spP3ySSsR2oZhd";
const BYTECODE = "0x6080";

const tx = (id: string, signature?: string[]): TronTransaction => ({
  txID: id,
  raw_data: {},
  raw_data_hex: `raw-${id}`,
  ...(signature === undefined ? {} : { signature }),
});

const node = () => {
  const mocks = {
    createSmartContract: vi.fn<
      (options: Record<string, unknown>, issuer: string) => Promise<TronTransaction>
    >(() => Promise.resolve(tx("deploy"))),
    triggerSmartContract: vi.fn<(...args: unknown[]) => Promise<unknown>>(() =>
      Promise.resolve({ result: { result: true }, transaction: tx("call") }),
    ),
    updateSetting: vi.fn(() => Promise.resolve(tx("setting"))),
    updateEnergyLimit: vi.fn<(...args: unknown[]) => Promise<TronTransaction>>(() =>
      Promise.resolve(tx("limit")),
    ),
    extendExpiration: vi.fn((t: TronTransaction) => Promise.resolve({ ...t, txID: `${t.txID}+` })),
  };
  return { mocks, api: mocks as unknown as BuilderNode };
};

const deployStep: FileStep = {
  kind: "deploy",
  contract: "UdawgV2",
  artifact: "contracts/udawg-v2/UdawgV2.sol:UdawgV2",
  bytecodeSha256: bytecodeSha256(BYTECODE),
  args: [FROM, "true", "12"],
  callValueSun: "0",
  energy: { deployer: null, consumeUserResourcePercent: 100, originEnergyLimit: null },
};

const artifact = () => ({
  contractName: "UdawgV2",
  bytecode: BYTECODE,
  abi: [
    { type: "constructor", inputs: [{ type: "address" }, { type: "bool" }, { type: "uint256" }] },
  ],
});

const options = (book: Record<string, string | null> = {}) => ({
  from: FROM,
  permissionId: 2,
  book,
  artifact,
  extendSeconds: 3600,
});

describe("build", () => {
  it("resolves placeholders from the book and refuses unknown ones", () => {
    expect(resolveAddress("<TronStakeV2>", { TronStakeV2: STAKE })).toBe(STAKE);
    expect(resolveAddress(FROM, {})).toBe(FROM);
    expect(() => resolveAddress("<TronStakeV2>", { TronStakeV2: null })).toThrow(/not deployed/);
  });

  it("reads types from a signature and checks values", () => {
    expect(signatureTypes("bindStake(address)")).toEqual(["address"]);
    expect(signatureTypes("open(uint256, bool)")).toEqual(["uint256", "bool"]);
    expect(signatureTypes("batch()")).toEqual([]);
    expect(typedValue("bool", "false", {})).toBe(false);
    expect(() => typedValue("uint256", "1.5", {})).toThrow(/whole number/);
  });

  it("builds a deploy with typed constructor args, the permission and a longer expiry", async () => {
    const { mocks: fake, api } = node();
    const [built] = await buildTransactions(api, [deployStep], options());
    expect(built?.transaction.txID).toBe("deploy+");
    expect(built?.signedBy).toEqual([]);
    const [deployOptions, issuer] = fake.createSmartContract.mock.calls[0] ?? [{}, ""];
    expect(issuer).toBe(FROM);
    expect(deployOptions.parameters).toEqual([FROM, true, "12"]);
    expect(deployOptions.permissionId).toBe(2);
    expect(fake.extendExpiration).toHaveBeenCalledWith(tx("deploy"), 3600);
  });

  it("refuses a deploy whose bytecode differs from the proposal", async () => {
    const step = { ...deployStep, bytecodeSha256: "0xdead" };
    await expect(buildTransactions(node().api, [step], options())).rejects.toThrow(/differs/);
  });

  it("builds a call against a recorded address", async () => {
    const { mocks: fake, api } = node();
    const step: FileStep = {
      kind: "call",
      contract: "UdawgV2",
      address: "<UdawgV2>",
      signature: "bindStake(address)",
      args: ["<TronStakeV2>"],
      callValueSun: "0",
    };
    await buildTransactions(api, [step], options({ UdawgV2: FROM, TronStakeV2: STAKE }));
    const call = fake.triggerSmartContract.mock.calls[0] ?? [];
    expect(call[0]).toBe(FROM);
    expect(call[1]).toBe("bindStake(address)");
    expect(call[3]).toEqual([{ type: "address", value: STAKE }]);
  });

  it("builds the energy settings of an energy proposal", async () => {
    const { mocks: fake, api } = node();
    const steps: FileStep[] = [
      {
        kind: "updateSetting",
        contractAddress: STAKE,
        ownerAddress: FROM,
        consumeUserResourcePercent: 40,
      },
      {
        kind: "updateEnergyLimit",
        contractAddress: STAKE,
        ownerAddress: FROM,
        originEnergyLimit: "100000",
      },
    ];
    const built = await buildTransactions(api, steps, { ...options(), extendSeconds: 0 });
    expect(built.map((item) => item.transaction.txID)).toEqual(["setting", "limit"]);
    expect(fake.updateEnergyLimit).toHaveBeenCalledWith(STAKE, 100000, FROM, { permissionId: 2 });
  });
});

describe("signatures", () => {
  const stored: ProposalTransaction = { step: 0, signedBy: [FROM], transaction: tx("a", ["s1"]) };

  it("adds a new signature and keeps the old ones", () => {
    const merged = mergeSigned(stored, tx("a", ["s1", "s2"]), STAKE);
    expect(merged.transaction.signature).toEqual(["s1", "s2"]);
    expect(merged.signedBy).toEqual([FROM, STAKE]);
  });

  it("refuses another transaction, a dropped signature or no new one", () => {
    expect(() => mergeSigned(stored, tx("b", ["s1", "s2"]), STAKE)).toThrow(/not the proposed/);
    expect(() => mergeSigned(stored, tx("a", ["s2"]), STAKE)).toThrow(/drops/);
    expect(() => mergeSigned(stored, tx("a", ["s1"]), STAKE)).toThrow(/no new/);
  });

  it("passes only when the threshold is reached", () => {
    expect(() => {
      assertEnoughWeight(0, { result: { code: "ENOUGH_PERMISSION" } });
    }).not.toThrow();
    expect(() => {
      assertEnoughWeight(0, {
        result: { code: "NOT_ENOUGH_PERMISSION" },
        permission: { threshold: 2 },
        current_weight: 1,
      });
    }).toThrow(/weight 1 of 2/);
  });
});

describe("broadcast", () => {
  const proposal = (): ProposalFile => ({
    network: "shasta",
    chainId: "0x94a9059e",
    migration: { id: "001", name: "udawg-v2-token" },
    steps: [deployStep, { kind: "call", address: FROM, signature: "batch()", args: [] }],
    signing: {
      from: FROM,
      permissionId: 0,
      builtAt: "",
      expiresAt: "",
      transactions: [
        { step: 0, signedBy: [FROM], transaction: tx("d", ["s"]) },
        { step: 1, signedBy: [FROM], transaction: tx("c", ["s"]) },
      ],
    },
  });

  const broadcastNode = (weight = "ENOUGH_PERMISSION") => {
    const mocks = {
      getSignWeight: vi.fn<(tx: TronTransaction) => Promise<SignWeight>>(() =>
        Promise.resolve({ result: { code: weight } }),
      ),
      sendRawTransaction: vi.fn((t: TronTransaction) =>
        Promise.resolve({ result: true, txid: t.txID }),
      ),
      getTransactionInfo: vi.fn((id: string) =>
        Promise.resolve({ id, receipt: { result: "SUCCESS" }, contract_address: "41abc" }),
      ),
    };
    return { mocks, api: mocks as BroadcastNode };
  };

  const wait = (saved: ProposalFile[]) => ({
    attempts: 2,
    delayMs: 0,
    sleep: () => Promise.resolve(),
    toBase58: (hex: string) => `T-${hex}`,
    save: (next: ProposalFile) => {
      saved.push(next);
    },
  });

  it("sends in order, saves after each and returns deployed addresses", async () => {
    const saved: ProposalFile[] = [];
    const { mocks: fake, api } = broadcastNode();
    const deployed = await broadcastProposal(api, proposal(), wait(saved));
    expect(deployed).toEqual({ UdawgV2: "T-41abc" });
    expect(fake.sendRawTransaction.mock.calls.map((call) => call[0].txID)).toEqual(["d", "c"]);
    expect(saved).toHaveLength(2);
    expect(saved[1]?.signing?.transactions.every((item) => item.broadcast !== undefined)).toBe(
      true,
    );
  });

  it("resumes without sending a transaction twice", async () => {
    const saved: ProposalFile[] = [];
    await broadcastProposal(broadcastNode().api, proposal(), wait(saved));
    const { mocks: fake, api } = broadcastNode();
    const deployed = await broadcastProposal(api, saved[1] as ProposalFile, wait([]));
    expect(fake.sendRawTransaction).not.toHaveBeenCalled();
    expect(deployed).toEqual({ UdawgV2: "T-41abc" });
  });

  it("refuses to send below the threshold", async () => {
    const { mocks: fake, api } = broadcastNode("NOT_ENOUGH_PERMISSION");
    await expect(broadcastProposal(api, proposal(), wait([]))).rejects.toThrow(/weight/);
    expect(fake.sendRawTransaction).not.toHaveBeenCalled();
  });
});
