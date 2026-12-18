---
"@udawgorg/contracts": minor
---

## ⛓️ Shasta replaces Nile (D25)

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
