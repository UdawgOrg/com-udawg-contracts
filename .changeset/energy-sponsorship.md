---
"com-udawg-tpl-contracts": minor
---

I add energy sponsorship (D15): `parseSponsorship`, `planEnergyUpdate`, `buildEnergyUpdate`, `readEnergyMetrics`, `readEnergyTotals`, the §9.3 budget math, `ENERGY_METRICS` and the bundled `sponsorship`. `npm run contracts:energy`, `contracts:energy:udawg-v1` and `contracts:energy:estimate` write unsigned energy proposals and `energy/estimate.json`, and deploy proposals now carry the sponsor account and each contract's energy settings.
