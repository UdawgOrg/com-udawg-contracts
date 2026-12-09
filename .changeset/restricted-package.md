---
"@udawgorg/contracts": patch
---

I publish `@udawgorg/contracts` as a restricted package while the repository is private. `npm:publish:worker` and `npm:publish:local` read `publishConfig.access` instead of always passing `--access public`, and add `--provenance` only for a public package from a public repository.
