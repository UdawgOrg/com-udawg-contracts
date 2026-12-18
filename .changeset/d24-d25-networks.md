---
"@udawgorg/contracts": minor
---

⛓️ I moved the testnet from Nile to Shasta (D25): `Network` is now `mainnet | shasta`, `deployments/shasta.json` records the Shasta UDAWG v1 copy `TBLUAJ22D6TagPUXjqi5UmqEYx9RdfkiAX`, and proposals, energy and verification target Shasta. The local node is the `com-udawg-tre` container on host port 8090 (D23, D24). New `npm run tron:local:udawg-v1` deploys a UDAWG v1 copy on the local node, and `npm run tron:local:fund -- <address> <trx>` sends local test TRX.
