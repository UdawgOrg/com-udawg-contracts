<!--
 Copyright 2026 Astitv Singh <https://github.com/astitvsingh>.
 SPDX-License-Identifier: Apache-2.0
-->

# ⛓️ @udawgorg/contracts

[![npm](https://img.shields.io/npm/v/@udawgorg/contracts.svg)](https://www.npmjs.com/package/@udawgorg/contracts)
[![CI](https://github.com/UdawgOrg/com-udawg-contracts/actions/workflows/ci.yml/badge.svg)](https://github.com/UdawgOrg/com-udawg-contracts/actions/workflows/ci.yml)
[![License](https://img.shields.io/badge/license-Apache%202.0-blue.svg)](LICENSE)

Add [UpDawg](https://udawg.com) to your TRON app. This package gives you:

- typed ABIs for every UpDawg contract;
- an address book for mainnet and the Shasta testnet;
- `bigint` reads of the live UDAWG v1 token;
- quotes that match the contract to the base unit;
- unsigned transactions for your user's wallet to sign.

It holds no key and signs nothing: your user's TronLink does that.

## 🗂️ Table Of Contents

- [⛓️ @udawgorg/contracts](#️-udawgorgcontracts)
  - [🗂️ Table Of Contents](#️-table-of-contents)
  - [📦 Install](#-install)
  - [🧭 How It Works](#-how-it-works)
  - [📒 Address Book](#-address-book)
  - [📖 Read UDAWG v1](#-read-udawg-v1)
  - [💱 Quote a Trade](#-quote-a-trade)
  - [✍️ Build and Sign](#️-build-and-sign)
  - [🐶 UDAWG v1 at a Glance](#-udawg-v1-at-a-glance)
  - [🧱 UDAWG v2 Preview](#-udawg-v2-preview)
  - [⚡ Energy Sponsorship](#-energy-sponsorship)
  - [🧬 ABIs and Sources](#-abis-and-sources)
  - [🚨 Errors](#-errors)
  - [Audit status](#audit-status)
  - [🔗 Links](#-links)

## 📦 Install

<img src="https://raw.githubusercontent.com/UdawgOrg/com-udawg-contracts/main/.github/readme/install.png" width="766" alt="Run npm install @udawgorg/contracts tronweb, import from the package, and use it in your dapp, bot or server.">

```bash
npm install @udawgorg/contracts tronweb
```

It is an ES module, and its TypeScript types are included. Every function takes a TronWeb instance that you create, for example TronLink's `window.tronWeb` in a browser or `new TronWeb({ fullHost })` on a server.

## 🧭 How It Works

<img src="https://raw.githubusercontent.com/UdawgOrg/com-udawg-contracts/main/.github/readme/how-it-works.png" width="921" alt="Your app uses reads, quotes and builders. Reads and builders use the address book and go through TronWeb, and TronLink signs and sends.">

```ts
import { buildUdawgV1Buy, readUdawgV1State, udawgV1QuoteBuy } from "@udawgorg/contracts";

const state = await readUdawgV1State(tronWeb, "shasta"); // 1. read
const { out } = udawgV1QuoteBuy(state, 25_000_000n); // 2. quote 25 TRX
const unsigned = await buildUdawgV1Buy(tronWeb, "shasta", from, 25_000_000n); // 3. build
const signed = await tronWeb.trx.sign(unsigned); // 4. the wallet signs
```

1. **Read** the contract state as `bigint`.
2. **Quote** what a trade will return, with the contract's own integer maths.
3. **Build** an unsigned transaction.
4. **Sign** it in the user's wallet, never in your code.

## 📒 Address Book

<img src="https://raw.githubusercontent.com/UdawgOrg/com-udawg-contracts/main/.github/readme/address-book.png" width="634" alt="addressOf returns the UDAWG v1 address on mainnet or shasta, and throws NotDeployedError for a contract that is not deployed yet.">

| Contract  | `mainnet`                            | `shasta`                             |
| :-------- | :----------------------------------- | :----------------------------------- |
| `UdawgV1` | `TFLBD1LgA9aqeJqiiUnHAd9q3CUpqvop3k` | `TBLUAJ22D6TagPUXjqi5UmqEYx9RdfkiAX` |
| `UdawgV2` | not deployed                         | not deployed                         |

```ts
import { addressBook, addressOf } from "@udawgorg/contracts";

addressOf("mainnet", "UdawgV1"); // "TFLBD1LgA9aqeJqiiUnHAd9q3CUpqvop3k"
addressOf("shasta", "UdawgV1"); // "TBLUAJ22D6TagPUXjqi5UmqEYx9RdfkiAX"
addressBook("shasta").chainId; // "0x94a9059e"
```

Build and test on `shasta` with free test TRX, then switch to `mainnet`. The raw book also ships as JSON under `@udawgorg/contracts/deployments/<network>.json`.

## 📖 Read UDAWG v1

<img src="https://raw.githubusercontent.com/UdawgOrg/com-udawg-contracts/main/.github/readme/read-udawg-v1.png" width="966" alt="Your app calls readUdawgV1State, the package asks a TRON node for the reserve, supply and fees, and returns them as bigint.">

```ts
import { readUdawgV1Account, readUdawgV1State } from "@udawgorg/contracts";

const state = await readUdawgV1State(tronWeb, "mainnet"); // reserve, supply, fees… as bigint
const me = await readUdawgV1Account(tronWeb, "mainnet", address); // balance, last claim… as bigint
```

The reads use constant calls only, so they cost nothing and need no signature.

## 💱 Quote a Trade

<img src="https://raw.githubusercontent.com/UdawgOrg/com-udawg-contracts/main/.github/readme/quote-a-trade.png" width="1007" alt="The state and the account go through udawgV1SupplyAfterClaim, then udawgV1QuoteBuy or udawgV1QuoteSell, which return out and tax.">

```ts
import { udawgV1QuoteBuy, udawgV1SupplyAfterClaim } from "@udawgorg/contracts";

const now = BigInt(Math.floor(Date.now() / 1000));
const totalSupply = udawgV1SupplyAfterClaim(state, me, now); // buy() pays rewards first
const { out, tax } = udawgV1QuoteBuy({ ...state, totalSupply }, 108_000_000n); // 108 TRX in sun
```

The quotes repeat the v1 contract's integer maths, so they are exact to the base unit. A buy of an exact multiple of 108 TRX gets 1% more. v1 takes no slippage limit, so quote right before the user signs.

## ✍️ Build and Sign

<img src="https://raw.githubusercontent.com/UdawgOrg/com-udawg-contracts/main/.github/readme/build-and-sign.png" width="953" alt="The package builds an unsigned transaction, TronLink signs it, and your app sends the signed transaction.">

```ts
import { buildUdawgV1Buy } from "@udawgorg/contracts";

const unsigned = await buildUdawgV1Buy(tronWeb, "mainnet", from, 108_000_000n);
const signed = await tronWeb.trx.sign(unsigned);
await tronWeb.trx.sendRawTransaction(signed);
```

| Write                    | Builder                                                                     |
| :----------------------- | :-------------------------------------------------------------------------- |
| 🟢 Buy with TRX          | `buildUdawgV1Buy`                                                           |
| 🔴 Sell for TRX          | `buildUdawgV1Sell`                                                          |
| 🎁 Claim, donate or burn | `buildUdawgV1ClaimReward` · `buildUdawgV1DonateReward` · `buildUdawgV1Burn` |
| 🔁 Transfer and approve  | `buildUdawgV1Transfer` · `buildUdawgV1Approve`                              |

TronWeb takes `callValue` as a JavaScript `number`, so `toCallValue` refuses any amount above `Number.MAX_SAFE_INTEGER` sun instead of rounding it.

## 🐶 UDAWG v1 at a Glance

<img src="https://raw.githubusercontent.com/UdawgOrg/com-udawg-contracts/main/.github/readme/udawg-v1-at-a-glance.png" width="866" alt="A holder buys UDAWG v1 with TRX, or sells, claims rewards and burns. The TRX reserve backs the price, and a pool pays holder rewards.">

```ts
import { udawgV1FeeTier } from "@udawgorg/contracts";

udawgV1FeeTier(500_000n); // { buyFee: 100n, sellFee: 1000n }: 1% and 10% under 1 TRX
udawgV1FeeTier(1_000_000_000_000_000n); // { buyFee: 9n, sellFee: 90n }: 0.09% and 0.9%
```

UDAWG v1 (`TFLBD1LgA9aqeJqiiUnHAd9q3CUpqvop3k`, 6 decimals) is live and immutable. Here is how it works:

- **Price:** the TRX the contract holds backs the price.
- **Buy:** mints against that reserve.
- **Sell:** burns and pays out TRX at the same ratio.
- **Fees:** eleven tiers by reserve size, from 1% to buy and 10% to sell under 1 TRX, down to 0.09% and 0.9% from 1,000,000,000 TRX.
- **Holder rewards:** paid on every transfer, buy, sell and burn.

The exact source ships in this package, and Tronscan verified it.

## 🧱 UDAWG v2 Preview

<img src="https://raw.githubusercontent.com/UdawgOrg/com-udawg-contracts/main/.github/readme/udawg-v2-preview.png" width="690" alt="The three UDAWG v2 contracts: the UdawgV2 token, the TronStakeV2 reserve and the TRC20Stakeable locker.">

```ts
import { NotDeployedError, readReserve } from "@udawgorg/contracts";

try {
  await readReserve(tronWeb, "mainnet");
} catch (error) {
  if (error instanceof NotDeployedError) console.log("UDAWG v2 is not live yet");
}
```

The UDAWG v2 contracts, typed ABIs, reads and builders ship ahead of deployment, so you can build against them. They have no address yet, and their reads and builders throw `NotDeployedError` until a release of this package records one. Run `npm run contracts:audit:check` (after `npm run hardhat:compile`) to verify the compiled v2 artifacts against the D17 compiler settings, D22 non-pausability, zero fund-sweep invariants, and numbered `001`–`005` migration sequence ahead of external audit and hardware-wallet/multisig deployment.

## ⚡ Energy Sponsorship

<img src="https://raw.githubusercontent.com/UdawgOrg/com-udawg-contracts/main/.github/readme/energy-sponsorship.png" width="773" alt="readEnergyMetrics reads the energy limit, use and share of each paying account through TronWeb.">

```ts
import { readEnergyMetrics } from "@udawgorg/contracts";

for (const { name, labels, value } of await readEnergyMetrics(tronWeb, "mainnet")) {
  console.log(name, labels, value); // value is a decimal string
}
```

On TRON, a contract owner can pay part of the energy that each call uses. `udawg_contract_consume_user_resource_percent` is the share the caller pays: 100 means the caller pays all of it, which is the UDAWG v1 setting on mainnet as of December 2026. `readEnergyMetrics` reads each paying account's energy limit, its use, and each contract's on-chain percent and cap. Amounts are decimal strings.

## 🧬 ABIs and Sources

<img src="https://raw.githubusercontent.com/UdawgOrg/com-udawg-contracts/main/.github/readme/abis-and-sources.png" width="772" alt="The package ships typed ABIs and the deployments JSON for tronWeb.contract, and the Solidity sources so you can verify them yourself.">

```ts
import { addressOf, udawgV1Abi } from "@udawgorg/contracts";
import book from "@udawgorg/contracts/deployments/shasta.json" with { type: "json" };

book.contracts.UdawgV1 === addressOf("shasta", "UdawgV1"); // true
const token = tronWeb.contract(udawgV1Abi, book.contracts.UdawgV1);
const supply = await token.totalSupply().call();
```

| Import                                                                                 | What you get                        |
| :------------------------------------------------------------------------------------- | :---------------------------------- |
| `udawgV1Abi`, `udawgV2Abi`, `tronStakeV2Abi`, `trc20StakeableAbi`, `proofOfReserveAbi` | typed ABIs as `const` arrays        |
| `@udawgorg/contracts/deployments/<network>.json`                                       | the raw address book                |
| `@udawgorg/contracts/contracts/<suite>/*.sol`                                          | the Solidity sources, for verifying |

## 🚨 Errors

<img src="https://raw.githubusercontent.com/UdawgOrg/com-udawg-contracts/main/.github/readme/errors.png" width="517" alt="A read or a builder returns a bigint or an unsigned transaction, or throws NotDeployedError, ContractCallError or SponsorshipConfigError.">

```ts
import { addressOf, ContractCallError, NotDeployedError } from "@udawgorg/contracts";

try {
  addressOf("mainnet", "UdawgV2");
} catch (error) {
  if (error instanceof NotDeployedError) console.log(error.contract, error.network);
  if (error instanceof ContractCallError) console.log(error.method);
}
```

The package never guesses an address or rounds an amount. When it cannot be exact, it throws.

## Audit status

UDAWG v2 (`UdawgV2`, `TronStakeV2`, and `TRC20Stakeable`) is **not externally audited yet**. An independent external security audit is planned once the platform earns revenue; until a report is published and linked here, every automated invariant and static-analysis check runs through `npm run contracts:audit:check` and `npm run contracts:static:check` (see [docs/static-analysis.md](docs/static-analysis.md)).

## 🔗 Links

- 🐶 [UpDawg](https://udawg.com)
- 📦 [@udawgorg/core](https://www.npmjs.com/package/@udawgorg/core): the TRX and UDAWG unit maths, address checks and the network table
- 🔎 [UDAWG v1 on Tronscan](https://tronscan.org/#/contract/TFLBD1LgA9aqeJqiiUnHAd9q3CUpqvop3k/code)
- 🤝 [Contributing](https://github.com/UdawgOrg/com-udawg-contracts/blob/main/.github/CONTRIBUTING.md)
- 🔒 [Security](https://github.com/UdawgOrg/com-udawg-contracts/blob/main/.github/SECURITY.md)
- 📄 [License](LICENSE) (Apache-2.0)
