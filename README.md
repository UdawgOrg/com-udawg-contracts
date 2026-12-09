<!--
 Copyright 2026 Astitv Singh <https://github.com/astitvsingh>.
 SPDX-License-Identifier: Apache-2.0
-->

# ⛓️ UpDawg Contracts Template (`com-udawg-tpl-contracts`)

This is the GitHub template I use to create `com-udawg-contracts`. It is derived from [`itsaorg/ts-blueprint`](https://github.com/itsaorg/ts-blueprint) and keeps its `.devenv`, Husky, Changesets, Git Flow scripts and `npm run check`. It has two outputs from one repo:

1. **Contracts.** Every UpDawg contract, current and future, lives here: one folder per suite under `contracts/`. The numbered files in `migrations/` deploy them in order, tronbox-style. On the local node they run live; on Nile and mainnet they become unsigned proposals that the timelocked multisig executes after the tests pass and the audit is done.
2. **npm package.** The same repo publishes `@udawgorg/contracts`: typed ABIs, the per-network address book, `bigint` reads, and unsigned transaction builders. It holds no key and signs nothing.

```mermaid
%%{init: {"theme": "base"}}%%
flowchart LR
  repo["⛓️ com-udawg-tpl-contracts"]
  suite["🧱 contracts/&lt;suite&gt;"]
  mig["🚚 migrations/NNN-*.ts"]
  tre["🐳 udawg-tre (local node)"]
  msig["🔐 timelocked multisig (Nile, mainnet)"]
  pkg["📦 @udawgorg/contracts"]
  dapps["🌐 dapps"]
  repo --> suite --> mig
  mig -- "npm run migrate:up" --> tre
  mig -- "npm run migrate:propose" --> msig
  repo --> pkg --> dapps
  classDef purple fill:#6d28d9,stroke:#4c1d95,color:#ffffff
  classDef sky fill:#38bdf8,stroke:#0369a1,color:#0c1a2b
  classDef amber fill:#f59e0b,stroke:#b45309,color:#1c1917
  classDef green fill:#22c55e,stroke:#15803d,color:#052e16
  classDef red fill:#ef4444,stroke:#b91c1c,color:#ffffff
  class repo purple
  class suite,mig sky
  class tre amber
  class msig red
  class pkg,dapps green
```

The design is locked in `com-udawg-infra` as decision D17. Read `TOKEN-AND-CONTRACTS.md` §6 to §9 there before changing a contract.

---

## 📑 Table of Contents

- [⛓️ UpDawg Contracts Template (`com-udawg-tpl-contracts`)](#️-updawg-contracts-template-com-udawg-tpl-contracts)
  - [📑 Table of Contents](#-table-of-contents)
  - [🧱 1. Contracts](#-1-contracts)
  - [💸 2. Money Flows](#-2-money-flows)
  - [🔒 3. Security Boundaries](#-3-security-boundaries)
  - [🚚 4. Migrations](#-4-migrations)
  - [🐳 5. Local Node in Docker Desktop](#-5-local-node-in-docker-desktop)
  - [📦 6. Package](#-6-package)
  - [🧭 7. Scripts](#-7-scripts)
  - [✅ 8. Quality Gate](#-8-quality-gate)
  - [🚀 9. Release Flow](#-9-release-flow)
  - [📁 10. Layout](#-10-layout)

---

## 🧱 1. Contracts

Three addresses carry v2. Each holds one asset and talks to the others through a small interface. Dependencies are constructor arguments, never hardcoded addresses.

```mermaid
%%{init: {"theme": "base"}}%%
flowchart LR
  token["🪙 UdawgV2&lt;br/&gt;balances, tax, rewards"]
  reserve["🏦 TronStakeV2&lt;br/&gt;TRX reserve, rentals"]
  locker["🔒 TRC20Stakeable&lt;br/&gt;staked UDAWG"]
  holder["👛 holder"]
  timelock["⏳ timelock"]
  reserve -- "mint / burn" --> token
  reserve -- "creditReward" --> token
  reserve -- "stakedSupply" --> locker
  locker -- "transferFrom" --> token
  holder -- "claim" --> token
  timelock -.-> token
  timelock -.-> reserve
  classDef purple fill:#6d28d9,stroke:#4c1d95,color:#ffffff
  classDef sky fill:#38bdf8,stroke:#0369a1,color:#0c1a2b
  classDef amber fill:#f59e0b,stroke:#b45309,color:#1c1917
  classDef green fill:#22c55e,stroke:#15803d,color:#052e16
  classDef red fill:#ef4444,stroke:#b91c1c,color:#ffffff
  class token purple
  class reserve sky
  class locker green
  class holder amber
  class timelock red
```

| Contract         | Holds                                                                                  | Interfaces                                                                                    |
| :--------------- | :------------------------------------------------------------------------------------- | :-------------------------------------------------------------------------------------------- |
| `UdawgV2`        | Token balances, the 0.1% tax, the fair reward index, `permit`. No TRX.                 | `IUdawgV2`, `IUdawgRewards`, TRC-20, metadata (6 decimals), TIP-2612, TRC-5267, TRC-165, burn |
| `TronStakeV2`    | The TRX reserve: liquid, frozen (delegated included) and unfreezing. Rentals, 30 slots | `ITronStakeV2`, `IProofOfReserve`                                                             |
| `TRC20Stakeable` | One staked TRC20 (`UdawgV2` here), pending unstakes and rewards owed. No TRX.          | `ITRC20Stakeable`, `IStakedSupply`                                                            |

- **Token.** `UpDawg` / `UDAWG`, 6 decimals. A wallet-to-wallet transfer withholds `taxBps` (10, so 0.1%) into the reward pool. A buy and a sell are taxed once inside `TronStakeV2`. Rewards are paid only by `claim()`, and equal balances over the same period earn the same amount. The pool's own balance never earns. Any holder may `burn` their own tokens.
- **Reserve.** `open(openingMint)` runs once, from the deployer, with the opening TRX: price = TRX ÷ mint, and the 0.1% tax applies to that mint. Later trades use `reserve() / totalSupply()`. `sell` pays from liquid TRX only.
- **Rental.** `rent(receiver, amountSun, days)` costs exactly `rentCost(amountSun, days)`. The TRX stays in the reserve. At that moment it is priced in UDAWG: 80% is minted to the locker for stakers (less the batch bounty) and 20% is never minted, so the price rises. TRX is never burnt.
- **Batch.** Anyone may call `batch()` once every 12 hours. It withdraws unfreezes the network reports as expired, freezes toward the staked share within the 20% liquid floor or queues one unfreeze slot (at most 30 of TRON's 32), and pays the caller 1% of the stakers' rental share, capped at `bountyCapSun` (10 TRX) worth of UDAWG.
- **Locker.** `stake`, `stakeWithPermit`, `requestUnstake`, `claimUnstake` after 15 days (principal and rewards together), `claimRewards`, and `harvest`. No admin.

A new suite (such as `udawg-v3`) gets its own folder under `contracts/` and its own numbered migrations after the last one.

## 💸 2. Money Flows

Every trade moves TRX into or out of `TronStakeV2`, and every UDAWG mint or burn goes through it.

```mermaid
%%{init: {"theme": "base", "themeVariables": {"actorBkg": "#6d28d9", "actorTextColor": "#ffffff", "actorBorder": "#4c1d95", "signalColor": "#0ea5e9", "signalTextColor": "#1e1b4b", "noteBkgColor": "#f59e0b", "noteTextColor": "#1c1917", "noteBorderColor": "#b45309"}}}%%
sequenceDiagram
  autonumber
  actor U as 👛 Holder
  participant R as 🏦 TronStakeV2
  participant T as 🪙 UdawgV2
  participant L as 🔒 TRC20Stakeable
  actor K as 🤖 Keeper
  rect rgba(34, 197, 94, 0.18)
    U->>R: buy(minOut) with TRX
    R->>T: mint UDAWG, less the 0.1% tax
    T-->>U: UDAWG
  end
  rect rgba(239, 68, 68, 0.15)
    U->>R: sell(amount, minTrxOut)
    R->>T: burn UDAWG
    R-->>U: TRX from liquid only
  end
  rect rgba(14, 165, 233, 0.15)
    U->>R: rent(receiver, amountSun, days) with TRX
    R->>T: mint the stakers' share to the locker
    T-->>L: rewards for stakers
    Note over R: 20% never minted, so the price rises
  end
  rect rgba(245, 158, 11, 0.18)
    K->>R: batch() every 12 hours
    R->>R: withdraw expired, freeze or queue one slot
    R->>T: mint the bounty (capped at 10 TRX)
    T-->>K: UDAWG bounty
  end
```

The value of a rental splits like this:

```mermaid
%%{init: {"theme": "base", "themeVariables": {"pie1": "#6d28d9", "pie2": "#f59e0b", "pie3": "#22c55e", "pieSectionTextColor": "#ffffff", "pieTitleTextColor": "#1e1b4b", "pieStrokeColor": "#ffffff"}}}%%
pie showData
  title 🏠 Rental value (%)
  "👥 Stakers" : 79.2
  "🤖 Batch bounty" : 0.8
  "🚫 Never minted" : 20
```

## 🔒 3. Security Boundaries

```mermaid
%%{init: {"theme": "base"}}%%
flowchart LR
  deployer["🧑‍💻 deployer"]
  timelock["⏳ timelock"]
  bound["🏦 bound TronStakeV2"]
  anyone["🌍 anyone"]
  bind["UdawgV2.bindStake (once)"]
  open["TronStakeV2.open (once)"]
  params["setLiquidFloorBps, setNeverMintBps,&lt;br/&gt;setBountyBps, setBountyCapSun,&lt;br/&gt;setRentBpsPerDay, tax"]
  mint["UdawgV2.mint / burn / creditReward"]
  pub["buy, sell, rent, batch, claim,&lt;br/&gt;stake, requestUnstake, claimUnstake"]
  deployer --> bind
  deployer --> open
  timelock --> params
  bound --> mint
  anyone --> pub
  classDef purple fill:#6d28d9,stroke:#4c1d95,color:#ffffff
  classDef red fill:#ef4444,stroke:#b91c1c,color:#ffffff
  classDef green fill:#22c55e,stroke:#15803d,color:#052e16
  class deployer,timelock,bound,anyone purple
  class bind,open,params,mint red
  class pub green
```

- `UdawgV2.bindStake` runs once, from the deployer only, so nobody can bind first. Only the bound `TronStakeV2` may `mint`, `burn` and `creditReward`, and `creditReward` reverts unless the tokens are already in the pool.
- `TronStakeV2` is the only caller of the Stake 2.0 builtins. It has no public freeze, delegate, undelegate, unfreeze or link function: the tests assert its exact list of entry points.
- The tax, liquid floor, `neverMintBps` (at least 10%), `bountyBps` (at most 2%), `bountyCapSun` and `rentBpsPerDay` change only through the timelock.
- A reentrancy guard covers every function that moves TRX or tokens. `buy(minOut)` and `sell(amount, minTrxOut)` revert past the caller's limit. Custom errors name the failing check.
- TRON lets anyone send plain TRX to any contract without running its code. On `TronStakeV2` that is a donation that only lifts the price. `TRC20Stakeable` has no payable function, so no call carrying TRX can succeed.
- Nothing reaches Nile or mainnet from a single key.

## 🚚 4. Migrations

Each file in `migrations/` is one ordered step, named `NNN-suite-step.ts` (001, 002, ... with no gap). It default-exports `defineMigration({ description, run })`, and `run` may only `deploy`, `call`, read an earlier `address`, and read an `account` or `amount` from `migrations/params/<network>.json`.

```mermaid
%%{init: {"theme": "base"}}%%
flowchart LR
  m1["001 🪙 udawg-v2-token"] --> m2["002 🔒 udawg-v2-locker"] --> m3["003 🏦 udawg-v2-reserve"] --> m4["004 🔗 udawg-v2-bind"] --> m5["005 🚀 udawg-v2-open"]
  m5 -.-> m6["006 ✨ next suite"]
  classDef sky fill:#38bdf8,stroke:#0369a1,color:#0c1a2b
  classDef green fill:#22c55e,stroke:#15803d,color:#052e16
  classDef lilac fill:#a78bfa,stroke:#6d28d9,color:#1e1b4b
  class m1,m2,m3,m4 sky
  class m5 green
  class m6 lilac
```

| Network           | How migrations run                                                                                                                                                                               |
| :---------------- | :----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `tre`             | Live, from the TRE dev key, on the `udawg-tre` container. Each migration is recorded in `deployments/tre.json` (git-ignored) before the next one starts.                                         |
| `nile`, `mainnet` | `migrate:propose` writes `proposals/<network>/NNN-name.json` with unsigned steps and bytecode hashes. After the multisig executes one, `migrate:record` adds it to `deployments/<network>.json`. |

```mermaid
%%{init: {"theme": "base", "themeVariables": {"actorBkg": "#0ea5e9", "actorTextColor": "#ffffff", "actorBorder": "#0369a1", "signalColor": "#6d28d9", "signalTextColor": "#1e1b4b", "noteBkgColor": "#f59e0b", "noteTextColor": "#1c1917", "noteBorderColor": "#b45309"}}}%%
sequenceDiagram
  actor M as 🧑‍💻 Maintainer
  participant P as 📄 proposals/network
  participant S as 🔐 Multisig + timelock
  participant B as 📒 deployments/network.json
  M->>P: npm run migrate:propose -- mainnet
  P->>S: unsigned steps + bytecode sha256
  Note over S: signers check the hashes, wait out the timelock
  S-->>M: executed, addresses on chain
  M->>B: npm run migrate:record -- mainnet NNN Name=T...
```

```mermaid
%%{init: {"theme": "base", "themeVariables": {"primaryColor": "#a78bfa", "primaryTextColor": "#1e1b4b", "primaryBorderColor": "#6d28d9", "lineColor": "#0ea5e9"}}}%%
stateDiagram-v2
  [*] --> Pending
  Pending --> Applied: migrate:up or migrate:record
  Applied --> Refused: file edited (sha256 changed)
  Refused --> Applied: revert the edit
  classDef amber fill:#f59e0b,stroke:#b45309,color:#1c1917
  classDef green fill:#22c55e,stroke:#15803d,color:#052e16
  classDef red fill:#ef4444,stroke:#b91c1c,color:#ffffff
  class Pending amber
  class Applied green
  class Refused red
```

`deployments/<network>.json` keeps, like tronbox's Migrations contract, the list of applied migrations with the sha256 of each file. The runner refuses to go on when an applied file was edited: an applied migration is history, so a change is a new numbered file. A param that is not decided yet is `null`, and any migration that reads it stops, so a proposal never carries a guessed timelock or amount. The Hardhat tests deploy through the same migrations, so the deploy path is tested on every run.

To add a contract: put it in `contracts/<suite>/` (test harnesses in `contracts/<suite>/mocks/`), run `npm run migrate:new -- <suite>-<step>`, fill in `run`, and add tests.

## 🐳 5. Local Node in Docker Desktop

```mermaid
%%{init: {"theme": "base"}}%%
flowchart LR
  start["▶️ npm run tron:node:start"] --> node["🐳 udawg-tre&lt;br/&gt;port 9090"]
  node --> up["🚚 migrate:up -- tre"]
  node --> test["🧪 hardhat:test"]
  node --> check["✅ check"]
  stop["⏹️ npm run tron:node:stop"] -.-> node
  classDef purple fill:#6d28d9,stroke:#4c1d95,color:#ffffff
  classDef amber fill:#f59e0b,stroke:#b45309,color:#1c1917
  classDef green fill:#22c55e,stroke:#15803d,color:#052e16
  classDef red fill:#ef4444,stroke:#b91c1c,color:#ffffff
  class start purple
  class node amber
  class up,test,check green
  class stop red
```

The node runs as the `udawg-tre` container, so I can watch its logs in Docker Desktop. `hardhat:test`, `migrate:up` and `check` reuse it while it is up; without it, `hardhat:test` starts its own node and removes it after the run. The runner notices a reset node (its local book no longer matches the chain) and starts again from migration 001.

## 📦 6. Package

```mermaid
%%{init: {"theme": "base"}}%%
flowchart LR
  dapp["🌐 dapp"] --> reads["📖 reads (bigint)"]
  dapp --> builders["🛠️ builders (unsigned tx)"]
  reads --> tw["⚙️ TronWeb"]
  builders --> tw
  tw --> tl["🦊 TronLink signs"]
  book["📒 deployments/*.json"] --> reads
  book --> builders
  classDef purple fill:#6d28d9,stroke:#4c1d95,color:#ffffff
  classDef sky fill:#38bdf8,stroke:#0369a1,color:#0c1a2b
  classDef amber fill:#f59e0b,stroke:#b45309,color:#1c1917
  classDef green fill:#22c55e,stroke:#15803d,color:#052e16
  class dapp purple
  class reads,builders sky
  class tw,tl green
  class book amber
```

```ts
import { readReserve, quoteBuy, buildBuy } from "@udawgorg/contracts";

const reserve = await readReserve(tronWeb, "mainnet"); // bigint sun
const { out } = await quoteBuy(tronWeb, "mainnet", 25_000_000n);
const unsigned = await buildBuy(tronWeb, "mainnet", from, 25_000_000n, (out * 995n) / 1000n);
// TronLink signs and broadcasts `unsigned`.
```

Reads return `bigint`. Builders return an unsigned transaction. TronWeb takes `callValue` as a JavaScript number, so `toCallValue` refuses any amount above `Number.MAX_SAFE_INTEGER` sun instead of rounding it. `addressOf` throws `NotDeployedError` instead of guessing. The `.sol` sources ship under `@udawgorg/contracts/contracts/*` and the address book under `@udawgorg/contracts/deployments/*.json`.

## 🧭 7. Scripts

```mermaid
%%{init: {"theme": "base", "themeVariables": {"primaryColor": "#6d28d9", "primaryTextColor": "#ffffff", "secondaryColor": "#38bdf8", "tertiaryColor": "#f59e0b"}}}%%
mindmap
  root((🧭 npm run))
    🛠️ Setup
      setup
      check
    🧱 Contracts
      hardhat:compile
      hardhat:test
      abi:generate
      contracts:verify
    🚚 Migrations
      migrate:new
      migrate:status
      migrate:up
      migrate:propose
      migrate:record
    🐳 Node
      tron:node:start
      tron:node:stop
```

| Script                                              | What it does                                                                                                  |
| :-------------------------------------------------- | :------------------------------------------------------------------------------------------------------------ |
| `npm run setup`                                     | `npm clean-install`, hooks and Git Flow.                                                                      |
| `npm run check`                                     | The full gate, same as CI: compile, ABIs, typecheck, format, lint, layout, unit, build, contract tests, pack. |
| `npm run hardhat:compile`                           | tron-solc 0.8.26, optimizer 200, Cancun, `viaIR`, plus typechain typings.                                     |
| `npm run hardhat:test`                              | Contract tests on a local TRON node (TRE) in Docker.                                                          |
| `npm run abi:generate`                              | Writes `src/abi/` from the artifacts and `deployments/*.json`.                                                |
| `npm run migrate:status -- <network>`               | Lists each migration as applied or pending on `tre`, `nile` or `mainnet`.                                     |
| `npm run migrate:up -- tre [--to NNN]`              | Runs the pending migrations on the local node, in order.                                                      |
| `npm run migrate:propose -- <nile\|mainnet>`        | Writes the pending migrations as unsigned proposals. Same bytes every run.                                    |
| `npm run migrate:record -- <network> NNN Name=T...` | Records an executed proposal and the addresses it deployed.                                                   |
| `npm run migrate:new -- <name>`                     | Writes the next numbered migration file.                                                                      |
| `npm run contracts:verify -- <nile\|mainnet>`       | Compiles, then writes the Tronscan bundle to `verification/<network>/<Contract>/`.                            |
| `npm run tron:node:start` / `tron:node:stop`        | Starts or removes the `udawg-tre` node on port 9090. Leave it up to watch it in Docker Desktop.               |

Docker must be running for `hardhat:test`, `migrate:up` and `check`. When `udawg-tre` is already up, `hardhat:test` reuses it instead of starting its own.

## ✅ 8. Quality Gate

`npm run check` runs the same ten steps as CI, in this order, and stops at the first failure.

```mermaid
%%{init: {"theme": "base"}}%%
flowchart LR
  s1["1 🧱 hardhat:compile"] --> s2["2 📜 abi:generate"] --> s3["3 🔎 tsc:typecheck"] --> s4["4 🎨 prettier:check"] --> s5["5 🧹 eslint:lint"]
  s5 --> s6["6 📐 layout:check"] --> s7["7 🧪 vitest:run"] --> s8["8 🏗️ tsc:build"] --> s9["9 ⛓️ hardhat:test"] --> s10["10 📦 npm:pack:smoke"]
  classDef purple fill:#6d28d9,stroke:#4c1d95,color:#ffffff
  classDef sky fill:#38bdf8,stroke:#0369a1,color:#0c1a2b
  classDef amber fill:#f59e0b,stroke:#b45309,color:#1c1917
  classDef green fill:#22c55e,stroke:#15803d,color:#052e16
  class s1,s2 purple
  class s3,s4,s5,s6 sky
  class s7,s8 amber
  class s9,s10 green
```

## 🚀 9. Release Flow

```mermaid
%%{init: {"theme": "base", "themeVariables": {"git0": "#6d28d9", "git1": "#0ea5e9", "git2": "#22c55e", "git3": "#f59e0b", "gitBranchLabel0": "#ffffff", "gitBranchLabel1": "#ffffff", "gitBranchLabel2": "#052e16", "gitBranchLabel3": "#1c1917", "tagLabelBackground": "#ef4444", "tagLabelColor": "#ffffff"}}}%%
gitGraph
  commit id: "init"
  branch develop
  checkout develop
  commit id: "develop"
  branch feature/5-release-docs
  checkout feature/5-release-docs
  commit id: "feature work"
  checkout develop
  merge feature/5-release-docs
  branch release/0.1.0
  checkout release/0.1.0
  commit id: "changeset:version"
  checkout main
  merge release/0.1.0 tag: "v0.1.0"
  checkout develop
  merge main id: "back-merge PR"
```

1. `npm run gf:release:start -- 0.1.0` from a synced `develop`, then `npm run changeset:version` to bump `package.json` and write `CHANGELOG.md`.
2. `npm run gf:release:publish` opens the release PR into `main`.
3. After the PR merges, `npm run gf:release:finish` checks the version and deletes the branch.
4. On `main`, `npm run git:tag:version -- --push` pushes `v0.1.0`, and `release.yml` runs `check`, `npm:release` and the GitHub Release.
5. Open the back-merge PR from `main` into `develop` so the version bump and `CHANGELOG.md` reach `develop`. `gf:release:finish` reminds me.

The template stays `"private": true`, so `npm:publish:worker` skips npm and the GitHub Release still goes out. `.changeset/config.json` versions the private template (`privatePackages.version: true`) without a tag from Changesets; `git:tag:version` makes the tag. `com-udawg-contracts` sets `"private": false` and publishes `@udawgorg/contracts` through npm Trusted Publishing.

## 📁 10. Layout

```mermaid
%%{init: {"theme": "base"}}%%
flowchart TB
  root["📁 repo"] --> c["🧱 contracts/"]
  root --> m["🚚 migrations/"]
  root --> s["⚙️ scripts/migrate/"]
  root --> d["📒 deployments/"]
  root --> p["📄 proposals/"]
  root --> e["⚡ energy/"]
  root --> src["📦 src/"]
  root --> t["🧪 tests/"]
  classDef purple fill:#6d28d9,stroke:#4c1d95,color:#ffffff
  classDef sky fill:#38bdf8,stroke:#0369a1,color:#0c1a2b
  classDef amber fill:#f59e0b,stroke:#b45309,color:#1c1917
  classDef green fill:#22c55e,stroke:#15803d,color:#052e16
  class root purple
  class c,m,s sky
  class d,p,e amber
  class src,t green
```

```text
contracts/            # Solidity, one folder per suite, shipped in the package
└── udawg-v2/         # UdawgV2, UdawgRewards, TronStakeV2, TRC20Stakeable
    ├── interfaces/   # IUdawgV2, IUdawgRewards, IStakedSupply, IProofOfReserve, ITronStakeV2, ITRC20Stakeable
    └── mocks/        # test harnesses only: never deployed, never shipped
migrations/           # NNN-suite-step.ts, run in order; params/<network>.json
scripts/migrate/      # the migration runner (catalog, book, live and propose executors)
deployments/          # nile.json and mainnet.json: addresses and applied migrations; null means not deployed
proposals/            # unsigned multisig steps written by migrate:propose
energy/               # sponsorship.json, the single source for energy settings (D15)
src/                  # @udawgorg/contracts: abi/, addresses, reads, builders, units
tests/hardhat/        # contract tests on the local TRON node
tests/unit/           # package tests (vitest)
```

The template stays `"private": true`. `com-udawg-contracts` sets `"name": "@udawgorg/contracts"` and `"private": false`.
