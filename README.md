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

> 🤝 Want to help build it? See [CONTRIBUTING](https://github.com/UdawgOrg/com-udawg-contracts/blob/main/.github/CONTRIBUTING.md).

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
  - [🔗 Links](#-links)

## 📦 Install

```mermaid
%%{init: {"theme": "base"}}%%
flowchart LR
  npm["📦 npm install @udawgorg/contracts tronweb"] --> esm["🧩 import from '@udawgorg/contracts'"] --> app["🌐 your dapp, bot or server"]
  classDef violet fill:#6d28d9,stroke:#4c1d95,color:#ffffff
  classDef sky fill:#38bdf8,stroke:#0369a1,color:#0c1a2b
  classDef green fill:#22c55e,stroke:#15803d,color:#052e16
  class npm violet
  class esm sky
  class app green
```

```bash
npm install @udawgorg/contracts tronweb
```

It is an ES module, and its TypeScript types are included. Every function takes a TronWeb instance that you create, for example TronLink's `window.tronWeb` in a browser or `new TronWeb({ fullHost })` on a server.

## 🧭 How It Works

```mermaid
%%{init: {"theme": "base"}}%%
flowchart LR
  app["🌐 your app"] --> reads["📖 reads (bigint)"]
  app --> quotes["💱 quotes (exact maths)"]
  app --> builders["🛠️ builders (unsigned tx)"]
  book["📒 address book"] --> reads
  book --> builders
  reads --> tw["⚙️ TronWeb"]
  builders --> tw
  tw --> tl["👛 TronLink signs and sends"]
  classDef violet fill:#6d28d9,stroke:#4c1d95,color:#ffffff
  classDef sky fill:#38bdf8,stroke:#0369a1,color:#0c1a2b
  classDef amber fill:#f59e0b,stroke:#b45309,color:#1c1917
  classDef green fill:#22c55e,stroke:#15803d,color:#052e16
  class app violet
  class reads,quotes,builders sky
  class book amber
  class tw,tl green
```

1. **Read** the contract state as `bigint`.
2. **Quote** what a trade will return, with the contract's own integer maths.
3. **Build** an unsigned transaction.
4. **Sign** it in the user's wallet, never in your code.

## 📒 Address Book

```mermaid
%%{init: {"theme": "base"}}%%
flowchart LR
  addressOf["📒 addressOf(network, name)"] --> main["🌐 mainnet · UdawgV1 TFLBD1…"]
  addressOf --> shasta["🧪 shasta · UdawgV1 TBLUAJ…"]
  addressOf -. "not deployed yet" .-> err["🚨 NotDeployedError"]
  classDef violet fill:#6d28d9,stroke:#4c1d95,color:#ffffff
  classDef green fill:#22c55e,stroke:#15803d,color:#052e16
  classDef amber fill:#f59e0b,stroke:#b45309,color:#1c1917
  classDef red fill:#ef4444,stroke:#b91c1c,color:#ffffff
  class addressOf violet
  class main green
  class shasta amber
  class err red
```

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

```mermaid
%%{init: {"theme": "base"}}%%
sequenceDiagram
  autonumber
  participant App as 🌐 Your app
  participant Pkg as ⛓️ @udawgorg/contracts
  participant Node as 🛰️ TRON node
  App->>Pkg: readUdawgV1State(tronWeb, "mainnet")
  Pkg->>Node: reserve(), totalSupply(), fees, pool…
  Node-->>Pkg: uint256 words
  Pkg-->>App: UdawgV1State (bigint)
```

```ts
import { readUdawgV1Account, readUdawgV1State } from "@udawgorg/contracts";

const state = await readUdawgV1State(tronWeb, "mainnet"); // reserve, supply, fees… as bigint
const me = await readUdawgV1Account(tronWeb, "mainnet", address); // balance, last claim… as bigint
```

The reads use constant calls only, so they cost nothing and need no signature.

## 💱 Quote a Trade

```mermaid
%%{init: {"theme": "base"}}%%
flowchart LR
  state["🧾 state + account"] --> claim["🎁 udawgV1SupplyAfterClaim"] --> buy["🟢 udawgV1QuoteBuy"]
  claim --> sell["🔴 udawgV1QuoteSell"]
  buy --> out["📤 out · tax"]
  sell --> out
  classDef sky fill:#38bdf8,stroke:#0369a1,color:#0c1a2b
  classDef green fill:#22c55e,stroke:#15803d,color:#052e16
  classDef red fill:#ef4444,stroke:#b91c1c,color:#ffffff
  classDef amber fill:#f59e0b,stroke:#b45309,color:#1c1917
  class state,claim sky
  class buy green
  class sell red
  class out amber
```

```ts
import { udawgV1QuoteBuy, udawgV1SupplyAfterClaim } from "@udawgorg/contracts";

const now = BigInt(Math.floor(Date.now() / 1000));
const totalSupply = udawgV1SupplyAfterClaim(state, me, now); // buy() pays rewards first
const { out, tax } = udawgV1QuoteBuy({ ...state, totalSupply }, 108_000_000n); // 108 TRX in sun
```

The quotes repeat the v1 contract's integer maths, so they are exact to the base unit. A buy of an exact multiple of 108 TRX gets 1% more. v1 takes no slippage limit, so quote right before the user signs.

## ✍️ Build and Sign

```mermaid
%%{init: {"theme": "base"}}%%
sequenceDiagram
  autonumber
  participant App as 🌐 Your app
  participant Pkg as ⛓️ @udawgorg/contracts
  participant TL as 👛 TronLink
  App->>Pkg: buildUdawgV1Buy(tronWeb, "mainnet", from, trxSun)
  Pkg-->>App: unsigned transaction
  App->>TL: tronWeb.trx.sign(unsigned)
  TL-->>App: signed transaction
  App->>TL: tronWeb.trx.sendRawTransaction(signed)
```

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

```mermaid
%%{init: {"theme": "base"}}%%
flowchart LR
  holder(["👤 holder"]) -- "buy() + TRX" --> token["🪙 UDAWG v1"]
  holder -- "sell · claimReward · burn" --> token
  token --- reserve["🏦 TRX reserve backs the price"]
  token --- pool["🎁 holder reward pool"]
  classDef violet fill:#6d28d9,stroke:#4c1d95,color:#ffffff
  classDef amber fill:#f59e0b,stroke:#b45309,color:#1c1917
  classDef green fill:#22c55e,stroke:#15803d,color:#052e16
  classDef sky fill:#38bdf8,stroke:#0369a1,color:#0c1a2b
  class token violet
  class reserve amber
  class pool green
  class holder sky
```

UDAWG v1 (`TFLBD1LgA9aqeJqiiUnHAd9q3CUpqvop3k`, 6 decimals) is live and immutable. Here is how it works:

- **Price:** the TRX the contract holds backs the price.
- **Buy:** mints against that reserve.
- **Sell:** burns and pays out TRX at the same ratio.
- **Fees:** eleven tiers by reserve size, from 1% to buy and 10% to sell under 1 TRX, down to 0.09% and 0.9% from 1,000,000,000 TRX.
- **Holder rewards:** paid on every transfer, buy, sell and burn.

The exact source ships in this package, and Tronscan verified it.

## 🧱 UDAWG v2 Preview

```mermaid
%%{init: {"theme": "base"}}%%
flowchart LR
  token["🪙 UdawgV2"] --- reserve["🏦 TronStakeV2"] --- locker["🔒 TRC20Stakeable"]
  classDef lilac fill:#a78bfa,stroke:#6d28d9,color:#1e1b4b
  class token,reserve,locker lilac
```

The UDAWG v2 contracts, typed ABIs, reads and builders ship ahead of deployment, so you can build against them. They have no address yet, and their reads and builders throw `NotDeployedError` until a release of this package records one.

## ⚡ Energy Sponsorship

```mermaid
%%{init: {"theme": "base"}}%%
flowchart LR
  tw["⚙️ TronWeb"] --> metrics["⚡ readEnergyMetrics(tronWeb, network)"] --> gauges["📊 limit · used · share per account"]
  classDef sky fill:#38bdf8,stroke:#0369a1,color:#0c1a2b
  classDef green fill:#22c55e,stroke:#15803d,color:#052e16
  class tw,metrics sky
  class gauges green
```

UpDawg sponsors part of the energy its contracts burn, so your users pay less. `readEnergyMetrics` reads each paying account's energy limit, its use, and each contract's on-chain percent and cap. Amounts are decimal strings.

## 🧬 ABIs and Sources

| Import                                                                                 | What you get                        |
| :------------------------------------------------------------------------------------- | :---------------------------------- |
| `udawgV1Abi`, `udawgV2Abi`, `tronStakeV2Abi`, `trc20StakeableAbi`, `proofOfReserveAbi` | typed ABIs as `const` arrays        |
| `@udawgorg/contracts/deployments/<network>.json`                                       | the raw address book                |
| `@udawgorg/contracts/contracts/<suite>/*.sol`                                          | the Solidity sources, for verifying |

## 🚨 Errors

```mermaid
%%{init: {"theme": "base"}}%%
flowchart LR
  call["📞 a read or a builder"] --> ok["✅ bigint or unsigned tx"]
  call -.-> nd["🚨 NotDeployedError: no address on that network"]
  call -.-> cc["🚨 ContractCallError: the node refused the call"]
  call -.-> sp["🚨 SponsorshipConfigError: a bad energy config"]
  classDef sky fill:#38bdf8,stroke:#0369a1,color:#0c1a2b
  classDef green fill:#22c55e,stroke:#15803d,color:#052e16
  classDef red fill:#ef4444,stroke:#b91c1c,color:#ffffff
  class call sky
  class ok green
  class nd,cc,sp red
```

The package never guesses an address or rounds an amount. When it cannot be exact, it throws.

## 🔗 Links

- 🐶 [UpDawg](https://udawg.com)
- 📦 [@udawgorg/core](https://www.npmjs.com/package/@udawgorg/core): the TRX and UDAWG unit maths, address checks and the network table
- 🔎 [UDAWG v1 on Tronscan](https://tronscan.org/#/contract/TFLBD1LgA9aqeJqiiUnHAd9q3CUpqvop3k/code)
- 🤝 [Contributing](https://github.com/UdawgOrg/com-udawg-contracts/blob/main/.github/CONTRIBUTING.md)
- 🔒 [Security](https://github.com/UdawgOrg/com-udawg-contracts/blob/main/.github/SECURITY.md)
- 📄 [License](LICENSE) (Apache-2.0)
