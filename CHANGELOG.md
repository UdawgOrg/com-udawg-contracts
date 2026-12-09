# Changelog

## 0.1.0

### Minor Changes

- 87edbf6: I make this repo the home of every UpDawg contract: one folder per suite under `contracts/`, deployed in order by numbered migrations (`migrate:status`, `migrate:up`, `migrate:propose`, `migrate:record`, `migrate:new`). `deployments/<network>.json` now records the applied migrations, and `contracts:deploy` is replaced by `migrate:propose`.
- 41e2328: I add the UDAWG v2 contracts (UdawgV2, TronStakeV2, TRC20Stakeable) with strict interfaces, Hardhat tests on a local TRON node, and the @udawgorg/contracts package: typed ABIs, the address book, bigint reads and unsigned transaction builders.

### Patch Changes

- 2fcffba: I make the 30-slot batch test independent of node speed, skip the npm publish for a `"private": true` template so the tag release goes out green, remind about the main → develop back-merge after a release, and rewrite the docs with diagrams for every section.
