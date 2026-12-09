---
"com-udawg-tpl-contracts": minor
---

I add the exact live UDAWG v1 source (`contracts/udawg-v1/`, unchanged from UdawgDAO/UpDawg-Smart-Contract at c4f660c and built with tron-solc 0.5.18 as Tronscan verified it), a second compile and test profile for it, and its package functions: bigint math that mirrors the v1 fee tiers, buy, sell, holder rewards and exchangeValue to the base unit, plus v1 reads and unsigned builders. The v1 ABI is now generated from that source. I mark udawg-v2 as a sample suite while D17 is pending.
