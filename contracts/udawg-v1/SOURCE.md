<!--
 Copyright 2026 Astitv Singh <https://github.com/astitvsingh>.
 SPDX-License-Identifier: Apache-2.0
 The .sol files in this folder are not covered by this header: they are
 the unmodified UDAWG v1 source, released into the public domain (Unlicense).
-->

# 🐶 UDAWG v1: exact live source

The `.sol` files here are the UDAWG v1 token that runs on TRON mainnet. I keep them byte for byte as published. Never edit, reformat or add a header to them.

```mermaid
%%{init: {"theme": "base"}}%%
flowchart LR
  gh["📦 UdawgDAO/UpDawg-Smart-Contract<br/>contract/*.sol @ c4f660c"] -->|"copied unchanged"| here["🐶 contracts/udawg-v1/"]
  scan["🔎 Tronscan verified source<br/>tron_0.5.18 · optimizer on"] -.->|"same code, blank lines aside"| here
  here -->|"hardhat.v1.config.cjs"| art[("artifacts-v1/")]
  live[("⛓️ TFLBD1LgA9aqeJqiiUnHAd9q3CUpqvop3k")] --- scan
  classDef src fill:#0ea5e9,stroke:#0369a1,color:#fff
  classDef me fill:#8b5cf6,stroke:#5b21b6,color:#fff
  classDef chain fill:#f59e0b,stroke:#b45309,color:#1f2937
  class gh,scan src
  class here me
  class art,live chain
```

## 📍 Provenance

| Field       | Value                                                                                                                                                                                  |
| :---------- | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Contract    | `UpDawg` in `Token.sol`                                                                                                                                                                |
| Address     | `TFLBD1LgA9aqeJqiiUnHAd9q3CUpqvop3k` (creator `TWKUfeAWJTsXjhoQx4p3spP3ySSsR2oZhd`)                                                                                                    |
| Created     | 2022-10-01 09:50:27 UTC; verified on Tronscan 2022-10-01                                                                                                                               |
| Source repo | [`UdawgDAO/UpDawg-Smart-Contract`](https://github.com/UdawgDAO/UpDawg-Smart-Contract) (the Tronscan GitHub link, `AiM-Technologyz/UpDawg-Smart-Contract`, resolves to the same commit) |
| Commit      | `c4f660c3ea9e418e8d2de357593df6d193f27d69`                                                                                                                                             |
| Compiler    | `tron_0.5.18` (Bacon v4.3), optimizer enabled                                                                                                                                          |
| License     | The Unlicense (public domain), as in the source repo                                                                                                                                   |

## 🏗️ Constructor arguments (as deployed)

| Argument        | Value                                  |
| :-------------- | :------------------------------------- |
| `TokenName`     | `UpDawg`                               |
| `TokenSymbol`   | `UDAWG`                                |
| `TokenDecimals` | `6`                                    |
| `InitialSupply` | `21` (21 UDAWG to the deployer)        |
| `ClaimPeriod`   | `86400` (one day)                      |
| `LaunchTime`    | `1667241000` (2022-10-31 18:30:00 UTC) |

## 🔐 SHA-256

| File                | SHA-256                                                            |
| :------------------ | :----------------------------------------------------------------- |
| `Context.sol`       | `1fcbeb21a893e5e83a4375a8e7edfe35d09738cbc210a9355bf1e72a4496b554` |
| `ITRC20.sol`        | `121423e21258266cb102ba5ce7e28a3d30a204a8de3f9283125d2e9f2670d25f` |
| `Ownable.sol`       | `c38758664f68b5e3c57f90040e4112638ebe8280e26b9cf9a8f1f9596b42f648` |
| `POR.sol`           | `56d1cae676d3c84a67b70c267fb956f319dec7d50191156b10571442921d4bb5` |
| `SafeMath.sol`      | `a5c69ff7cb0544d2957f5d266e296d6c9a75d6b4cb3be6b4b55b05f3f0659e5a` |
| `TRC20.sol`         | `e4747edec1b7d4cd5472c17ad5c648045e4c00bccbf127953aeab058696229d6` |
| `TRC20Detailed.sol` | `b140372d4e4006d3d1da71878f8a8edebf741963f3ad7e818ef052ced68f069d` |
| `TRC20Hodl.sol`     | `7e2e48982d66f2c7eae564cae6144816fe0a5c3552c90c3d57af50931d08ecf2` |
| `Token.sol`         | `3f1a86ed36b72f0ec50893fb145912a2dfd9f833963fe3f7529152f6dd6529ef` |
