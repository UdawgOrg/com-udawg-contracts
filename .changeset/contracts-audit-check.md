---
"@udawgorg/contracts": minor
---

Add automated pre-audit verification script (`npm run contracts:audit:check`) and unit tests checking compiled `UdawgV2`, `TronStakeV2`, and `TRC20Stakeable` artifacts against D17 compiler settings, D22 non-pausability, zero fund-sweep functions, D23 non-payability, and numbered migration order (`Refs: #30`, human audit and hardware-wallet multisig deploy still required).
