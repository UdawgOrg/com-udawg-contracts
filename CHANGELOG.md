# Changelog

## 0.1.0

### Minor Changes

- 6c57227: I publish this repo as the public npm package `@udawgorg/contracts`: typed ABIs for UDAWG v1, UdawgV2, TronStakeV2, TRC20Stakeable and IProofOfReserve, the `deployments/{nile,mainnet}.json` address book, `bigint` reads, the exact UDAWG v1 math, unsigned transaction builders, and the `.sol` sources. It holds no key, signs nothing, and takes `tronweb` as a peer dependency.
- d6d1b50: I add energy sponsorship (D15): `parseSponsorship`, `planEnergyUpdate`, `buildEnergyUpdate`, `readEnergyMetrics`, `readEnergyTotals`, the §9.3 budget math, `ENERGY_METRICS` and the bundled `sponsorship`. `npm run contracts:energy`, `contracts:energy:udawg-v1` and `contracts:energy:estimate` write unsigned energy proposals and `energy/estimate.json`, and deploy proposals now carry the sponsor account and each contract's energy settings.
- e63007e: I add contracts:verify:check, which fails unless Tronscan shows every deployed contract in deployments/<network>.json as verified and records the answer in result.json.
- 6689b61: I added `contracts:proposal:sign` and `contracts:proposal:broadcast`. Sign builds a proposal's transactions once and serves a 127.0.0.1 page where the TronLink extension signs them with the chosen permission. Broadcast sends them once they reach the threshold, waits for receipts, and records the migration. `contracts:deploy` is the same as `migrate:propose`.
- d1e1352: Add stateful UDAWG v2 protocol invariant tests (`Invariants.test.ts`), set `NO_PROXY=127.0.0.1,localhost` in `hardhat:test`, and sync shared `.devenv` scripts to complete CONTRACTS-03.

### Patch Changes

- fbbadf6: `npm:publish:worker` and `npm:publish:local` read `publishConfig.access` instead of always passing `--access public`, and add `--provenance` only for a public package from a public repository.
