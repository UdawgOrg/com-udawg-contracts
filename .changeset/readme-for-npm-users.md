---
"@udawgorg/contracts": patch
---

## 📖 A README for npm users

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
