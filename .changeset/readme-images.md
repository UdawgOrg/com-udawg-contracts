---
"@udawgorg/contracts": patch
---

## 🖼️ README diagrams that npm can show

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
