<!--
 Copyright 2026 Astitv Singh <https://github.com/astitvsingh>.
 SPDX-License-Identifier: Apache-2.0
-->

# 🧭 Repo Guide (`com-udawg-contracts`)

> This is the contributor guide to the repo. The package page for npm users is the [README](../README.md).

This repo holds every UpDawg TRON contract and publishes `@udawgorg/contracts`. I made it from the GitHub template [`com-udawg-tpl-contracts`](https://github.com/UdawgOrg/com-udawg-tpl-contracts) (`npm run git:template:sync` brings later template changes in), which comes from [`itsaorg/ts-blueprint`](https://github.com/itsaorg/ts-blueprint) and keeps its `.devenv`, Husky, Changesets, Git Flow scripts and `npm run check`. It has two outputs from one repo:

1. **Contracts.** Every UpDawg contract, current and future, lives here: one folder per suite under `contracts/`. The numbered files in `migrations/` deploy them in order, tronbox-style. On the local node they run live; on Shasta and mainnet they become unsigned proposals that the timelocked multisig executes after the tests pass and the audit is done.
2. **npm package.** The same repo publishes `@udawgorg/contracts`: typed ABIs, the per-network address book, `bigint` reads, and unsigned transaction builders. It holds no key and signs nothing.

```mermaid
%%{init: {"theme": "base"}}%%
flowchart LR
  repo["⛓️ com-udawg-contracts"]
  suite["🧱 contracts/&lt;suite&gt;"]
  mig["🚚 migrations/NNN-*.ts"]
  tre["🐳 com-udawg-tre (local node)"]
  msig["🔐 timelocked multisig (Shasta, mainnet)"]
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

It has two suites:

| Suite                 | Status                             | Compiler                       | What it is                                                                                                                                                                                  |
| :-------------------- | :--------------------------------- | :----------------------------- | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `contracts/udawg-v1/` | 🟢 **Live on mainnet**, immutable  | tron-solc 0.5.18, optimizer on | The exact UDAWG v1 source behind [`TFLBD1LgA9aqeJqiiUnHAd9q3CUpqvop3k`](https://tronscan.org/#/contract/TFLBD1LgA9aqeJqiiUnHAd9q3CUpqvop3k/code), byte for byte, with its package functions |
| `contracts/udawg-v2/` | 🟡 **Design locked, not deployed** | tron-solc 0.8.26, viaIR        | UDAWG v2 as locked in D17 (`com-udawg-infra` `manuals/ARCHITECTURE.md` §1). It is not deployed: CONTRACTS-03 tests it and CONTRACTS-02 audits it before the multisig proposal               |

Read `manuals/TOKEN-AND-CONTRACTS.md` §1 (v1) and §6 to §9 (v2 draft) in `com-udawg-infra` before changing a contract.

---

## 📑 Table of Contents

- [🧭 Repo Guide (`com-udawg-contracts`)](#-repo-guide-com-udawg-contracts)
  - [📑 Table of Contents](#-table-of-contents)
  - [🧱 1. Contracts](#-1-contracts)
    - [🐶 1.1 UDAWG v1 (live, exact source)](#-11-udawg-v1-live-exact-source)
    - [🧱 1.2 UDAWG v2 (D17 locked, not deployed)](#-12-udawg-v2-d17-locked-not-deployed)
    - [➕ 1.3 Adding a suite](#-13-adding-a-suite)
  - [💸 2. Money Flows](#-2-money-flows)
  - [🔒 3. Security Boundaries](#-3-security-boundaries)
  - [🚚 4. Migrations](#-4-migrations)
  - [🐳 5. Local Node in Docker Desktop](#-5-local-node-in-docker-desktop)
    - [🔐 5.1 Env Files](#-51-env-files)
  - [📦 6. Package](#-6-package)
    - [⚡ 6.1 Energy Sponsorship (D15)](#-61-energy-sponsorship-d15)
  - [🧭 7. Scripts](#-7-scripts)
  - [✅ 8. Quality Gate](#-8-quality-gate)
  - [🚀 9. Release Flow](#-9-release-flow)
  - [📁 10. Layout](#-10-layout)

---

## 🧱 1. Contracts

### 🐶 1.1 UDAWG v1 (live, exact source)

`contracts/udawg-v1/` holds the nine files of [`UdawgDAO/UpDawg-Smart-Contract`](https://github.com/UdawgDAO/UpDawg-Smart-Contract) at commit `c4f660c`, unchanged. They are the same source Tronscan verified for `TFLBD1LgA9aqeJqiiUnHAd9q3CUpqvop3k` (`tron_0.5.18`, optimizer on); the two differ only in blank lines. [`SOURCE.md`](../contracts/udawg-v1/SOURCE.md) lists every file's SHA-256 and the live constructor arguments. Never edit these files: v1 is immutable on chain, and the copy here must stay the code that runs there.

```mermaid
%%{init: {"theme": "base"}}%%
flowchart TB
  subgraph v1["🐶 contracts/udawg-v1 · tron-solc 0.5.18"]
    updawg["🪙 UpDawg (Token.sol)<br/>UDAWG · 6 decimals"]
    por["🏦 POR.sol<br/>TRX reserve · fee tiers · launch time"]
    hodl["🎁 TRC20Hodl.sol<br/>holder reward pool"]
    trc20["📄 TRC20 · TRC20Detailed · Ownable<br/>Context · SafeMath · ITRC20"]
  end
  user(["👤 holder"]) -->|"buy() + TRX"| updawg
  user -->|"sell · claimReward · donateReward · burn"| updawg
  updawg --- por
  updawg --- hodl
  updawg --- trc20
  owner(["👑 owner"]) -.->|"3/5 of every fee"| updawg
  classDef tok fill:#8b5cf6,stroke:#5b21b6,color:#fff
  classDef res fill:#f59e0b,stroke:#b45309,color:#1f2937
  classDef pool fill:#10b981,stroke:#047857,color:#fff
  classDef base fill:#e2e8f0,stroke:#64748b,color:#1f2937
  classDef who fill:#0ea5e9,stroke:#0369a1,color:#fff
  class updawg tok
  class por res
  class hodl pool
  class trc20 base
  class user,owner who
```

- **Buy.** `buy()` mints `supply × (reserve + trx) / reserve − supply` less the buy fee. A buy of an exact multiple of 108 TRX gets 1% more. Of the fee, 3/5 goes to the owner, 1/5 to the holder pool, and 1/5 is never minted.
- **Sell.** `sell(amount)` burns the amount less the sell fee and pays TRX so the reserve keeps the same ratio to supply. Of the fee, 3/5 goes to the owner, 1/5 to the pool and 2/5 is burnt.
- **Fees.** Eleven tiers by reserve size, from 1% buy / 10% sell under 1 TRX down to 0.09% / 0.9% from 1,000,000,000 TRX. Recalibrated after every trade.
- **Holder rewards.** Every transfer, buy, sell and burn first pays the caller `time × balance × pool / claimPeriod / totalSupply` from the pool, plus 0.01% inflation.
- **Launchpad.** Before the launch time, `airDropClaim()` mints 21,000,000 UDAWG per call and trading is closed.

v1 has no migration: it is already live, and `deployments/mainnet.json` records its address. The tests deploy it on the local node with the live constructor arguments.

### 🧱 1.2 UDAWG v2 (D17 locked, not deployed)

> [!WARNING]
> D17 locks the v2 design, but these contracts are not deployed. CONTRACTS-03 finishes their tests and CONTRACTS-02 audits them before the multisig proposal. Nothing here proposes v2 to Shasta or mainnet while the params are `null`, no v2 contract has a pause function (D22, locked), and `EpochSettlement` stays unbuilt until D16 is locked.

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

### ➕ 1.3 Adding a suite

A new suite (for example `udawg-v3`) gets its own folder with its own `interfaces/` and `mocks/`, and its own numbered migrations after the last one. `@openzeppelin/hardhat-tron` runs one tron-solc version per Hardhat run, so a suite on another compiler gets its own profile, the way `udawg-v1` does:

```mermaid
%%{init: {"theme": "base"}}%%
flowchart LR
  compile(["⚙️ npm run hardhat:compile"])
  compile --> p1["hardhat.config.cjs<br/>tron-solc 0.8.26<br/>contracts/ minus udawg-v1"]
  compile --> p2["hardhat.v1.config.cjs<br/>tron-solc 0.5.18<br/>contracts/udawg-v1"]
  p1 --> a1[("artifacts/ · types/typechain/")]
  p2 --> a2[("artifacts-v1/ · types/typechain-v1/")]
  a1 --> abi["🧬 abi:generate<br/>src/abi/*.ts"]
  a2 --> abi
  classDef run fill:#6d28d9,stroke:#4c1d95,color:#fff
  classDef cfg fill:#0ea5e9,stroke:#0369a1,color:#fff
  classDef out fill:#f59e0b,stroke:#b45309,color:#1f2937
  classDef gen fill:#10b981,stroke:#047857,color:#fff
  class compile run
  class p1,p2 cfg
  class a1,a2 out
  class abi gen
```

`npm run hardhat:test` runs `tests/hardhat/` under the first profile and `tests/hardhat-v1/` under the second, on the same `com-udawg-tre` node.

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
- Nothing reaches Shasta or mainnet from a single key.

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

| Network             | How migrations run                                                                                                                                                                               |
| :------------------ | :----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `tre`               | Live, from the TRE dev key, on the `com-udawg-tre` container. Each migration is recorded in `deployments/tre.json` (git-ignored) before the next one starts.                                     |
| `shasta`, `mainnet` | `migrate:propose` writes `proposals/<network>/NNN-name.json` with unsigned steps and bytecode hashes. After the multisig executes one, `migrate:record` adds it to `deployments/<network>.json`. |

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

### 🔏 Signing in TronLink

I sign a proposal in the TronLink browser extension. No key ever reaches a script or this repo.

1. `npm run contracts:proposal:sign -- shasta proposals/shasta/001-udawg-v2-token.json --from T...` builds the unsigned transactions once and stores them in the file under `signing`. `<Contract>` placeholders come from `deployments/<network>.json`. A deploy is refused when this build's bytecode sha256 differs from the proposal's. Each transaction gets 12 hours to collect signatures (`--expire-hours`, at most 23).
2. The script prints a `127.0.0.1` link with a one-time token. I open it in the browser that has TronLink, check every step, and press **Sign in TronLink**. TronLink calls `multiSign` with the proposal's permission (`--permission-id`: 0 for the owner, 2 for an active multisig permission).
3. Each signed transaction goes back to the script. The script stores it only if it has the same txID and raw data and keeps every earlier signature. Every other signer runs the same command on the committed file, and the signatures add up.
4. `npm run contracts:proposal:broadcast -- shasta <file>` checks each transaction's weight against the threshold, sends them in order, and waits for each receipt. For a migration proposal it then runs the same check as `migrate:record`, with the deployed addresses. It saves progress after each transaction, so a stopped run picks up where it left off.

When the transactions expire before every signer is done, I run sign again with `--rebuild`, and everyone signs the new transactions.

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
  start["▶️ npm run tron:node:start"] --> node["🐳 com-udawg-tre&lt;br/&gt;port 8090"]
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

The node runs as the `com-udawg-tre` container, so I can watch its logs in Docker Desktop. `hardhat:test`, `migrate:up` and `check` reuse it while it is up; without it, `hardhat:test` starts its own node and removes it after the run. The runner notices a reset node (its local book no longer matches the chain) and starts again from migration 001.

### 🔐 5.1 Env Files

I run `npm run setup`, then `npm run tron:node:start` and `npm run hardhat:test`. Env files live in `.envs/`: `npm run setup` (through `prepare`) creates the real files from the committed `*.sample` files, and `npm run env:check` (part of `npm run check`) keeps them documented and secret-free. `hardhat.config.cjs` and the `.devenv` scripts load them with Node's built-in `process.loadEnvFile`; a value already set in the shell wins. See `com-udawg-infra` `manuals/LOCAL-DEV-GUIDE.md` §3.

| Variable                            | What it does                                                             |
| :---------------------------------- | :----------------------------------------------------------------------- |
| `TRE_URL`, `TRE_IMAGE`              | The local TRE node: JSON-RPC URL and Docker image.                       |
| `TRE_PRIVATE_KEY`                   | Empty in every sample. TRE only; empty means the well-known TRE dev key. |
| `TRON_NILE_URL`, `TRON_MAINNET_URL` | TronGrid full hosts for the energy and proposal scripts.                 |
| `TRON_PRO_API_KEY`                  | Optional TronGrid rate-limit key, set only in `.envs/.env.local`.        |
| `NPM_DIST_TAG`                      | Optional dist-tag override for `npm:release`.                            |

No sample ever holds a private key or mnemonic: contracts deploy to shasta and mainnet only through the timelocked multisig proposal, and keys never live in a file on a server.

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

For v1, the package mirrors the contract's integer math, so a quote is exact to the base unit. `tests/hardhat-v1/` checks every function against the deployed bytecode.

```ts
import {
  readUdawgV1State,
  readUdawgV1Account,
  udawgV1SupplyAfterClaim,
  udawgV1QuoteBuy,
  buildUdawgV1Buy,
} from "@udawgorg/contracts";

const state = await readUdawgV1State(tronWeb, "mainnet");
const me = await readUdawgV1Account(tronWeb, "mainnet", from);
const now = BigInt(Math.floor(Date.now() / 1000));
const totalSupply = udawgV1SupplyAfterClaim(state, me, now); // buy() claims first
const { out, tax } = udawgV1QuoteBuy({ ...state, totalSupply }, 108_000_000n);
const unsigned = await buildUdawgV1Buy(tronWeb, "mainnet", from, 108_000_000n);
```

| v1 function                                                                                                    | Kind     | Mirrors          |
| :------------------------------------------------------------------------------------------------------------- | :------- | :--------------- |
| `udawgV1FeeTier(reserve)`                                                                                      | math     | `_calibrateFees` |
| `udawgV1PendingReward(state, account, now)` · `udawgV1SupplyAfterClaim`                                        | math     | `_claimReward`   |
| `udawgV1QuoteBuy(state, trxSun)` · `udawgV1QuoteSell(state, amount)`                                           | math     | `_buy` · `_sell` |
| `udawgV1ExchangeValue(state, trxSun)`                                                                          | math     | `exchangeValue`  |
| `readUdawgV1State` · `readUdawgV1Account` · `readUdawgV1ExchangeValue`                                         | reads    | the v1 views     |
| `buildUdawgV1Buy` · `Sell` · `ClaimReward` · `DonateReward` · `Burn` · `AirDropClaim` · `Transfer` · `Approve` | builders | the v1 writes    |

v1 has no slippage argument: `buy()` and `sell()` take what the curve gives, so I quote right before signing.

Reads return `bigint`. Builders return an unsigned transaction. TronWeb takes `callValue` as a JavaScript number, so `toCallValue` refuses any amount above `Number.MAX_SAFE_INTEGER` sun instead of rounding it. `addressOf` throws `NotDeployedError` instead of guessing. The `.sol` sources ship under `@udawgorg/contracts/contracts/*` and the address book under `@udawgorg/contracts/deployments/*.json`.

### ⚡ 6.1 Energy Sponsorship (D15)

`energy/sponsorship.json` is the one source for who pays energy (TOKEN-AND-CONTRACTS.md §8.2). Energy amounts are decimal strings. A contract's owner pays part of every call only after its `originEnergyLimit` cap is set above 0: the parser refuses a percent below 100 without one.

```bash
npm run contracts:energy:estimate -- mainnet          # energy_used per method → energy/estimate.json
npm run contracts:energy:udawg-v1                     # proposals/mainnet/energy-UdawgV1.json for the creator key
npm run contracts:energy -- TronStakeV2 mainnet       # proposals/mainnet/energy-TronStakeV2.json for the sponsor account
```

- The estimate uses `triggerconstantcontract` only, so nothing is signed or sent. It records the cap of §9.3 (twice the hungriest method) and, once `dailyBudgetEnergy` is set, the TRX to stake with 30% headroom. `TRON_PRO_API_KEY` raises the TronGrid rate limit; without it the script backs off on HTTP 429.
- An energy proposal holds one `UpdateSettingContract` and, when a cap is set, one `UpdateEnergyLimitContract`. Only the contract's origin account can sign them: the creator `TWKUfe…ZZhd` for UDAWG v1, the sponsor account for every new contract.
- `migrate:propose` writes each deploy step with `energy`: the sponsor account as deployer and the contract's percent and cap, so a new contract is created with its sponsorship already set.

```ts
import { readEnergyMetrics, planEnergyUpdate, buildEnergyUpdate } from "@udawgorg/contracts";

const samples = await readEnergyMetrics(tronWeb, "mainnet"); // [{ name, labels, value: "decimal" }]
const unsigned = await buildEnergyUpdate(tronWeb, planEnergyUpdate("mainnet", "UdawgV1"));
```

`readEnergyMetrics` returns the gauges the infra energy exporter serves (`ENERGY_METRICS`): each paying account's limit, use and share of the daily budget, and each contract's on-chain percent and cap. `udawg_energy_trx_burned_sun_total` is a counter the exporter sums from receipts.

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
    ⚡ Energy
      contracts:energy
      contracts:energy:udawg-v1
      contracts:energy:estimate
    🚚 Migrations
      migrate:new
      migrate:status
      migrate:up
      migrate:propose
      migrate:record
      contracts:deploy
      contracts:proposal:sign
      contracts:proposal:broadcast
    🐳 Node
      tron:node:start
      tron:node:stop
```

| Script                                                                                  | What it does                                                                                                                                           |
| :-------------------------------------------------------------------------------------- | :----------------------------------------------------------------------------------------------------------------------------------------------------- |
| `npm run setup`                                                                         | `npm clean-install`, hooks and Git Flow.                                                                                                               |
| `npm run check`                                                                         | The full gate, same as CI: compile, ABIs, typecheck, format, lint, layout, env, unit, build, contract tests, pack.                                     |
| `npm run hardhat:compile`                                                               | tron-solc 0.8.26, optimizer 200, Cancun, `viaIR`, plus typechain typings.                                                                              |
| `npm run hardhat:test`                                                                  | Contract tests on a local TRON node (TRE) in Docker.                                                                                                   |
| `npm run abi:generate`                                                                  | Writes `src/abi/` from the artifacts and `deployments/*.json`.                                                                                         |
| `npm run migrate:status -- <network>`                                                   | Lists each migration as applied or pending on `tre`, `shasta` or `mainnet`.                                                                            |
| `npm run migrate:up -- tre [--to NNN]`                                                  | Runs the pending migrations on the local node, in order.                                                                                               |
| `npm run migrate:propose -- <shasta\|mainnet>`                                          | Writes the pending migrations as unsigned proposals. Same bytes every run.                                                                             |
| `npm run migrate:record -- <network> NNN Name=T...`                                     | Records an executed proposal and the addresses it deployed.                                                                                            |
| `npm run contracts:deploy -- <shasta\|mainnet>`                                         | The same as `migrate:propose`: writes the pending migrations as unsigned proposals.                                                                    |
| `npm run contracts:proposal:sign -- <network> <file> [--from T...] [--permission-id N]` | Builds the proposal's transactions once and serves a page on 127.0.0.1 where TronLink signs them.                                                      |
| `npm run contracts:proposal:broadcast -- <network> <file>`                              | Sends the signed transactions once they reach the threshold, waits for receipts, and records the migration.                                            |
| `npm run migrate:new -- <name>`                                                         | Writes the next numbered migration file.                                                                                                               |
| `npm run contracts:verify -- <shasta\|mainnet>`                                         | Compiles, then writes the Tronscan bundle to `verification/<network>/<Contract>/`.                                                                     |
| `npm run contracts:verify:check -- <shasta\|mainnet>`                                   | Fails unless Tronscan shows every deployed contract as verified; writes `result.json` (mainnet needs `TRON_PRO_API_KEY`).                              |
| `npm run contracts:energy -- <Contract> <network>`                                      | Writes the unsigned energy settings proposal for the contract's owner from `energy/sponsorship.json`.                                                  |
| `npm run contracts:energy:udawg-v1`                                                     | The same for UDAWG v1 on mainnet, signed by the creator key.                                                                                           |
| `npm run contracts:energy:estimate -- <network> [--from T...]`                          | Measures energy per method on `shasta` or `mainnet` and writes `energy/estimate.json`.                                                                 |
| `npm run tron:node:start` / `tron:node:stop`                                            | Starts or removes the `com-udawg-tre` node on port 8090. Leave it up to watch it in Docker Desktop.                                                    |
| `npm run tron:local:udawg-v1 [-- --supply <udawg> --reserve-trx <trx>]`                 | Deploys a UDAWG v1 copy on the local node and prints the address for `UDAWG_V1_ADDRESS` with `TRON_NETWORK=local`. Run it again after each node start. |
| `npm run tron:local:fund -- <address> [trx]`                                            | Sends local test TRX from the node's funded account to a wallet. Local node only; the TRX is worthless.                                                |

Docker must be running for `hardhat:test`, `migrate:up` and `check`. When `com-udawg-tre` is already up, `hardhat:test` reuses it instead of starting its own.

## ✅ 8. Quality Gate

`npm run check` runs the same eleven steps as CI, in this order, and stops at the first failure.

```mermaid
%%{init: {"theme": "base"}}%%
flowchart LR
  s1["1 🧱 hardhat:compile"] --> s2["2 📜 abi:generate"] --> s3["3 🔎 tsc:typecheck"] --> s4["4 🎨 prettier:check"] --> s5["5 🧹 eslint:lint"]
  s5 --> s6["6 📐 layout:check"] --> s7["7 🔐 env:check"] --> s8["8 🧪 vitest:run"] --> s9["9 🏗️ tsc:build"] --> s10["10 ⛓️ hardhat:test"] --> s11["11 📦 npm:pack:smoke"]
  classDef purple fill:#6d28d9,stroke:#4c1d95,color:#ffffff
  classDef sky fill:#38bdf8,stroke:#0369a1,color:#0c1a2b
  classDef amber fill:#f59e0b,stroke:#b45309,color:#1c1917
  classDef green fill:#22c55e,stroke:#15803d,color:#052e16
  class s1,s2 purple
  class s3,s4,s5,s6,s7 sky
  class s8,s9 amber
  class s10,s11 green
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

`package.json` is not `"private"`, so `npm:publish:worker` publishes `@udawgorg/contracts` through npm Trusted Publishing, bound to `release.yml`. The package and this repository are both public, because a public package publishes the same source and nothing here is sensitive (no keys, no user data). `publishConfig.access` decides the access, and `npm:publish:worker` and `npm:publish:local` both read it. npm allows provenance only for a public package from a public repository, so the worker leaves out `--provenance` when `access` is `restricted` or `release.yml` reports `REPO_PRIVATE`. If the package ever has to be private, `publishConfig.access` becomes `"restricted"` and the repository goes private with it. Before the first tag I set it up once, by hand, from my own npm login: `npm run npm:publish:local` reserves the name with `0.0.0`, then `npm run npm:trust` binds `release.yml`. After `v0.1.0` is out, `npm run npm:deprecate:reservation` marks `0.0.0` deprecated. A release publishes the package and never deploys a contract. `git:tag:version` makes the tag.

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
├── udawg-v1/         # exact live v1 source (tron-solc 0.5.18) and SOURCE.md: never edited
└── udawg-v2/         # UdawgV2, UdawgRewards, TronStakeV2, TRC20Stakeable (D17 locked, not deployed)
    ├── interfaces/   # IUdawgV2, IUdawgRewards, IStakedSupply, IProofOfReserve, ITronStakeV2, ITRC20Stakeable
    └── mocks/        # test harnesses only: never deployed, never shipped
migrations/           # NNN-suite-step.ts, run in order; params/<network>.json
scripts/migrate/      # the migration runner (catalog, book, live and propose executors)
deployments/          # shasta.json and mainnet.json: addresses and applied migrations; null means not deployed
proposals/            # unsigned multisig steps written by migrate:propose
energy/               # sponsorship.json (the single source for energy settings, D15) and estimate.json
src/                  # @udawgorg/contracts: abi/, addresses, reads, builders, units, udawg-v1/
hardhat.config.cjs    # tron-solc 0.8.26 profile (everything but udawg-v1)
hardhat.v1.config.cjs # tron-solc 0.5.18 profile for udawg-v1
tests/hardhat/        # contract tests on the local TRON node
tests/hardhat-v1/     # v1 bytecode against the v1 package math
tests/unit/           # package tests (vitest)
```

`package.json` names the package `@udawgorg/contracts` and is not private. Its `files` list ships `dist/`, `contracts/` without `mocks/`, `deployments/` and `energy/`.
