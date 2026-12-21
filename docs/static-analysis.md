<!--
 Copyright 2026 Astitv Singh <https://github.com/astitvsingh>.
 SPDX-License-Identifier: Apache-2.0
-->

# 🛡️ Static Analysis (`contracts:static:check`)

Automated static analysis for UDAWG v2 (`contracts/udawg-v2/`) runs through `npm run contracts:static:check` (defined in `.devenv/tools/contracts/static-check.mjs`).

## 🔧 Tooling & Scope

- **Slither (`trailofbits/eth-security-toolbox`, pinned by digest):** runs against Hardhat's precompiled `artifacts/build-info/` AST bundle (`--compile-force-framework hardhat --hardhat-ignore-compile --hardhat-artifacts-directory artifacts --filter-paths 'node_modules|mocks|udawg-v1'`). Using the Hardhat `tron-solc 0.8.26` build-info allows Slither to inspect `UdawgV2.sol`, `TRC20Stakeable.sol`, and the EVM-compatible paths of `TronStakeV2.sol` without modifying production contract sources.
- **Excluded paths:** `node_modules/`, test-only `contracts/**/mocks/`, and legacy immutable `contracts/udawg-v1/` (compiled with `tron-solc 0.5.18` and already deployed on TRON mainnet at `TFLBD1LgA9aqeJqiiUnHAd9q3CUpqvop3k`).
- **Aderyn:** `Cyfrin/aderyn` has been retired and archived upstream with official distribution channels withdrawn. `contracts:static:check` runs Aderyn automatically if a local `aderyn` binary or `ADERYN_IMAGE` container image is configured, and skips cleanly otherwise.
- **Pinned image:** `DEFAULT_SLITHER_IMAGE` in `static-check.mjs` is `trailofbits/eth-security-toolbox@sha256:ba14bb9c…f378`, so the same commit always runs the same Slither and detectors. `SLITHER_IMAGE` overrides it for one run.
- **Gate behavior:** fails on incomplete Slither runs or any `High`-severity finding not explicitly listed in `HIGH_ALLOWLIST`.

## 📌 Bumping the Slither image

1. I run `npm run contracts:static:digest` (or `-- <image>:<tag>` for another tag). It pulls the tag and prints `trailofbits/eth-security-toolbox@sha256:…`.
2. I try the new digest once with `SLITHER_IMAGE=<digest>` set for `npm run contracts:static:check`.
3. When it passes with the same allowlisted `High` findings, I put the digest in `DEFAULT_SLITHER_IMAGE`, update the line above and the recorded findings below, and ship it through an issue and pull request like any other change. A new `High` finding gets fixed or justified here first.

## 🔍 TRON TVM / SlithIR Limitation

`TronStakeV2.sol` uses TRON Stake 2.0 compiler builtins (`freezebalancev2`, `unfreezebalancev2`, `withdrawexpireunfreeze`, `expireUnfreezeBalanceV2`, `delegateResource`, `unDelegateResource`) in `rent()`, `endRental()`, and `batch()`. Because upstream Slither does not model these TVM builtins, SlithIR lowering stops inside those three functions (`Missing function Variable not found: withdrawexpireunfreeze()`), causing downstream state-write detectors (`uninitialized-state`, `constable-states`) to miss updates made inside `batch()`. Direct EVM `solc 0.8.26` runs cleanly on `UdawgV2.sol` (0 results) and `TRC20Stakeable.sol` without IR errors.

## 📋 Recorded Findings (40 contracts analyzed, 24 results)

### `UdawgV2.sol`

- **0 findings** across all 102 detectors (`High=0`, `Medium=0`, `Low=0`, `Informational=0`, `Optimization=0`).

### `TRC20Stakeable.sol` (1 High, 6 Medium, 2 Low)

| Severity / Confidence | Detector | Location | Disposition | Reason |
| :--- | :--- | :--- | :--- | :--- |
| High / Medium | `reentrancy-balance` | `_stake` (`TRC20Stakeable.sol#151-163`) | Allowlisted false positive | Both external entrypoints (`stake`, `stakeWithPermit`) carry `ReentrancyGuard.nonReentrant`; reading `asset.balanceOf(address(this))` before/after `transferFrom` measures actual fee-on-transfer receipts after `_sync()` and `_settle()` have run. |
| Medium / High | `incorrect-equality` | `_settle` (`#178`), `claimRewards` (`#130`), `_sync` (`#169`), `_stake` (`#158`) | Accepted | Strict equality checks `paidRewardPerShare[account] == rps` (index cache short-circuit) and `== 0` guards (`received == 0`, `_stakedSupply == 0`, `reward == 0`); none test contract ETH/TRX balance equality. |
| Medium / Medium | `reentrancy-no-eth` | `_stake` (`TRC20Stakeable.sol#151-163`) | Accepted | Both entrypoints are `nonReentrant`; `_staked`, `_stakedSupply`, and `accounted` can only be updated after `received` is measured from the immutable constructor-pinned `asset` token. |
| Medium / Medium | `unused-return` | `harvest` (`TRC20Stakeable.sol#137-140`) | Accepted | `try IClaimable(address(asset)).claim() {} catch {}` intentionally ignores the returned payout integer because `_sync()` measures the delta directly via `asset.balanceOf(address(this)) - accounted`. |
| Low / Medium | `reentrancy-benign` | `harvest` (`TRC20Stakeable.sol#137-140`) | Accepted | `harvest()` is `nonReentrant` and intentionally pulls asset rewards before `_sync()` updates `accounted` and `rewardPerShare`. |
| Low / Medium | `timestamp` | `claimUnstake` (`TRC20Stakeable.sol#105-124`) | Accepted | Enforces `UNSTAKE_DELAY = 15 days` via `_now() < request.readyAt`, far above ~3s TRON block timestamp variance. |

### `TronStakeV2.sol` (4 High, 1 Informational, 10 Optimization)

| Severity / Confidence | Detector | Location | Disposition | Reason |
| :--- | :--- | :--- | :--- | :--- |
| High / High | `uninitialized-state` | `frozen` (`#51`), `unfreezing` (`#53`), `slotHead` (`#58`), `slotTail` (`#59`) | Allowlisted false positive | All four start at `0` at deploy (`opened = false`) and are written inside `batch()` and `_retire()`, which SlithIR skips due to TVM Stake 2.0 builtins (`freezebalancev2`, `withdrawexpireunfreeze`, `unfreezebalancev2`). |
| Informational / High | `low-level-calls` | `sell` (`TronStakeV2.sol#160-176`) | Accepted | Uses `payable(msg.sender).call{value: trxOut}("")` guarded by `nonReentrant`, `whenOpened`, and checked `(bool ok, )` after burning tokens and crediting tax so smart-account receivers work cleanly. |
| Optimization / High | `constable-states` | `liquidFloorBps`, `neverMintBps`, `bountyBps`, `bountyCapSun`, `frozen`, `unfreezing`, `bountyAccrued`, `slotHead`, `slotTail` | Accepted false positive | Every listed variable is mutable: governance setters (`setLiquidFloorBps`, `setNeverMintBps`, `setBountyBps`, `setBountyCapSun`) update the config bounds, and `batch()`/`_creditRental()`/`_retire()` update the reserve/bounty/slot state. |
| Optimization / High | `immutable-states` | `rentBpsPerDay` (`TronStakeV2.sol#49`) | Accepted false positive | Intentionally mutable via timelocked governance setter `setRentBpsPerDay(uint256)` (`TronStakeV2.sol#301-305`). |
