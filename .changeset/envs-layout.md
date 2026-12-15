---
"@udawgorg/contracts": minor
---

I add the `.envs/` layout: five documented samples for every variable the Hardhat config and the scripts read (`TRE_URL`, `TRE_IMAGE`, `TRE_PRIVATE_KEY`, `TRON_NILE_URL`, `TRON_MAINNET_URL`, `TRON_PRO_API_KEY`, `NPM_DIST_TAG`), `npm run env:init` (also run by `prepare`) and `npm run env:check` (part of `npm run check`). `hardhat.config.cjs` and the `.devenv` scripts load `.envs/` with Node's built-in `process.loadEnvFile`. `TRE_PRIVATE_KEY` stays empty in every sample, and an empty value still falls back to the local TRE dev key: contracts deploy only through the timelocked multisig proposal.
