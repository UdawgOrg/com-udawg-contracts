# Changelog

## 0.2.1

### Patch Changes

- ed42609: ## 🖼️ README diagrams that npm can show

  ### 🗂️ Table Of Contents
  - [✨ What changed](#-what-changed)

  ### ✨ What changed

  npmjs.com does not draw Mermaid, so the README showed raw diagram code there. It now shows rendered images with alt text. Every section now has a usage example, and "ABIs and Sources" has a diagram. The Errors diagram had a syntax error and now draws. The Energy section says who pays today: the caller pays all the energy of UDAWG v1 on mainnet. CONTRIBUTING is linked once. The code of the package is unchanged.

  ```mermaid
  %%{init: {"theme": "base"}}%%
  flowchart LR
    src["📝 .github/readme/*.mmd"] -- "readme:diagrams:render" --> png["🖼️ .png"]
    png --> npm["📦 npm page"]
    png --> gh["🐙 GitHub"]
    classDef violet fill:#6d28d9,stroke:#4c1d95,color:#ffffff
    classDef green fill:#22c55e,stroke:#15803d,color:#052e16
    class src,png violet
    class npm,gh green
  ```

## 0.2.0

### Minor Changes

- d7eef41: ## ⛓️ Shasta replaces Nile (D25)

  ### 🗂️ Table Of Contents
  - [🧪 Shasta testnet](#-shasta-testnet)
  - [💻 Local node](#-local-node)
  - [⚠️ Upgrade notes](#️-upgrade-notes)

  ### 🧪 Shasta testnet

  I moved the testnet from Nile to Shasta. `Network` is now `mainnet | shasta`. `deployments/shasta.json` records the Shasta UDAWG v1 copy `TBLUAJ22D6TagPUXjqi5UmqEYx9RdfkiAX` (chain id `0x94a9059e`), and proposals, energy and verification target Shasta.

  ```mermaid
  %%{init: {"theme": "base"}}%%
  flowchart LR
    book["📒 address book"] --> main["🌐 mainnet · TFLBD1…"]
    book --> shasta["🧪 shasta · TBLUAJ…"]
    book -. "removed" .-> nile["🗑️ nile"]
    classDef violet fill:#6d28d9,stroke:#4c1d95,color:#ffffff
    classDef green fill:#22c55e,stroke:#15803d,color:#052e16
    classDef amber fill:#f59e0b,stroke:#b45309,color:#1c1917
    classDef gray fill:#e2e8f0,stroke:#64748b,color:#1f2937
    class book violet
    class main green
    class shasta amber
    class nile gray
  ```

  ### 💻 Local node

  The local node is the `com-udawg-tre` container on host port 8090 (D23, D24). `npm run tron:local:udawg-v1` deploys a UDAWG v1 copy on it, and `npm run tron:local:fund -- <address> <trx>` sends local test TRX.

  ### ⚠️ Upgrade notes
  - Replace `"nile"` with `"shasta"` in calls such as `addressOf("nile", …)`.
  - The testnet variable is now `TRON_SHASTA_URL` (it was `TRON_NILE_URL`).

- 4b5b17a: ## 🔐 The `.envs/` layout

  ### 🗂️ Table Of Contents
  - [📁 Samples and scripts](#-samples-and-scripts)
  - [🛡️ Keys](#️-keys)

  ### 📁 Samples and scripts

  I added the `.envs/` layout: five documented samples for every variable the Hardhat config and the scripts read (`TRE_URL`, `TRE_IMAGE`, `TRE_PRIVATE_KEY`, `TRON_SHASTA_URL`, `TRON_MAINNET_URL`, `TRON_PRO_API_KEY`, `NPM_DIST_TAG`), `npm run env:init` (also run by `prepare`) and `npm run env:check` (part of `npm run check`). `hardhat.config.cjs` and the `.devenv` scripts load `.envs/` with Node's built-in `process.loadEnvFile`.

  ```mermaid
  %%{init: {"theme": "base"}}%%
  flowchart LR
    samples["📄 .envs/*.sample"] -- "env:init" --> real["🔐 .envs/.env.* (gitignored)"]
    real -- "process.loadEnvFile" --> tools["🛠️ hardhat.config.cjs · .devenv scripts"]
    pkg["📦 published package"] -. "never reads" .-> real
    classDef sky fill:#38bdf8,stroke:#0369a1,color:#0c1a2b
    classDef amber fill:#f59e0b,stroke:#b45309,color:#1c1917
    classDef green fill:#22c55e,stroke:#15803d,color:#052e16
    class samples sky
    class real,tools amber
    class pkg green
  ```

  ### 🛡️ Keys

  `TRE_PRIVATE_KEY` stays empty in every sample, and an empty value falls back to the local node's dev key. Contracts reach Shasta and mainnet only through the timelocked multisig proposal.

### Patch Changes

- eaa4571: ## 📌 Hardhat 2 stays pinned

  ### 🗂️ Table Of Contents
  - [🔧 What changed](#-what-changed)

  ### 🔧 What changed

  I pinned the Hardhat 2 toolchain in Dependabot. It no longer opens Hardhat 3, hardhat-ethers 4, hardhat-chai-matchers 3 or chai 5+ bumps, because `@openzeppelin/hardhat-tron` still needs Hardhat 2.

  ```mermaid
  %%{init: {"theme": "base"}}%%
  flowchart LR
    dep["🤖 Dependabot"] -- "Hardhat 2.x patches" --> ok["✅ opened"]
    dep -. "Hardhat 3 · ethers 4 · chai 5+" .-> skip["⏸️ ignored until hardhat-tron supports them"]
    classDef sky fill:#38bdf8,stroke:#0369a1,color:#0c1a2b
    classDef green fill:#22c55e,stroke:#15803d,color:#052e16
    classDef amber fill:#f59e0b,stroke:#b45309,color:#1c1917
    class dep sky
    class ok green
    class skip amber
  ```

- 79f3a48: ## 📖 A README for npm users

  ### 🗂️ Table Of Contents
  - [✨ What changed](#-what-changed)

  ### ✨ What changed

  I rewrote the README for developers who add UpDawg to their app. It has a Mermaid diagram and a usage example for every step: the address book, reads, quotes, building and signing, the UDAWG v1 and v2 contracts, energy, ABIs and errors. The repo guide for contributors moved, unchanged, to `.github/REPO-GUIDE.md`, and the README links CONTRIBUTING once.

  ```mermaid
  %%{init: {"theme": "base"}}%%
  flowchart LR
    readme["📖 README"] --> users["👩‍💻 package users"]
    contrib["🤝 CONTRIBUTING + REPO-GUIDE"] --> devs["🛠️ contributors"]
    readme -. "one link" .-> contrib
    classDef violet fill:#6d28d9,stroke:#4c1d95,color:#ffffff
    classDef sky fill:#38bdf8,stroke:#0369a1,color:#0c1a2b
    class readme,users violet
    class contrib,devs sky
  ```

## 0.1.0

### Minor Changes

- 6c57227: I publish this repo as the public npm package `@udawgorg/contracts`: typed ABIs for UDAWG v1, UdawgV2, TronStakeV2, TRC20Stakeable and IProofOfReserve, the `deployments/{nile,mainnet}.json` address book, `bigint` reads, the exact UDAWG v1 math, unsigned transaction builders, and the `.sol` sources. It holds no key, signs nothing, and takes `tronweb` as a peer dependency.
- d6d1b50: I add energy sponsorship (D15): `parseSponsorship`, `planEnergyUpdate`, `buildEnergyUpdate`, `readEnergyMetrics`, `readEnergyTotals`, the §9.3 budget math, `ENERGY_METRICS` and the bundled `sponsorship`. `npm run contracts:energy`, `contracts:energy:udawg-v1` and `contracts:energy:estimate` write unsigned energy proposals and `energy/estimate.json`, and deploy proposals now carry the sponsor account and each contract's energy settings.
- e63007e: I add contracts:verify:check, which fails unless Tronscan shows every deployed contract in deployments/<network>.json as verified and records the answer in result.json.
- 6689b61: I added `contracts:proposal:sign` and `contracts:proposal:broadcast`. Sign builds a proposal's transactions once and serves a 127.0.0.1 page where the TronLink extension signs them with the chosen permission. Broadcast sends them once they reach the threshold, waits for receipts, and records the migration. `contracts:deploy` is the same as `migrate:propose`.
- d1e1352: Add stateful UDAWG v2 protocol invariant tests (`Invariants.test.ts`), set `NO_PROXY=127.0.0.1,localhost` in `hardhat:test`, and sync shared `.devenv` scripts to complete CONTRACTS-03.

### Patch Changes

- fbbadf6: `npm:publish:worker` and `npm:publish:local` read `publishConfig.access` instead of always passing `--access public`, and add `--provenance` only for a public package from a public repository.
