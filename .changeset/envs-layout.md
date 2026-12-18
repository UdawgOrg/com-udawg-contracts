---
"@udawgorg/contracts": minor
---

## 🔐 The `.envs/` layout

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
