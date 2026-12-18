---
"@udawgorg/contracts": patch
---

## 📌 Hardhat 2 stays pinned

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
