# Support

## How to get help

```mermaid
%%{init: {"theme": "base"}}%%
flowchart LR
  search["🔎 search issues"] --> found{"answered?"}
  found -- "yes" --> done["✅ done"]
  found -- "no" --> form["📝 issue form"]
  sec["🔐 security or conduct"] --> policy["SECURITY.md"]
  classDef purple fill:#6d28d9,stroke:#4c1d95,color:#ffffff
  classDef lilac fill:#a78bfa,stroke:#6d28d9,color:#1e1b4b
  classDef sky fill:#38bdf8,stroke:#0369a1,color:#0c1a2b
  classDef amber fill:#f59e0b,stroke:#b45309,color:#1c1917
  classDef green fill:#22c55e,stroke:#15803d,color:#052e16
  classDef red fill:#ef4444,stroke:#b91c1c,color:#ffffff
  class search sky
  class found purple
  class done green
  class form amber
  class sec,policy red
```

1. Search existing [issues](https://github.com/UdawgOrg/com-udawg-tpl-contracts/issues) for the same question. If maintainers have enabled **Discussions**, search there too (templates live under `.github/DISCUSSION_TEMPLATE/` — enable Discussions in repo Settings first; there is no guaranteed public Discussions URL until then).
2. For defects, features, or chores, open an issue with the matching form under **New issue**.
3. For security or conduct reports, do **not** open a public issue — follow [SECURITY.md](SECURITY.md).

## What maintainers cover

```mermaid
%%{init: {"theme": "base"}}%%
flowchart LR
  m["🧑‍🔧 maintainers"] --> t["📋 template use"]
  m --> b["🐞 package, contracts, migrations, toolchain bugs"]
  m --> d["📘 CONTRIBUTING and HOW-TO"]
  classDef purple fill:#6d28d9,stroke:#4c1d95,color:#ffffff
  classDef lilac fill:#a78bfa,stroke:#6d28d9,color:#1e1b4b
  classDef sky fill:#38bdf8,stroke:#0369a1,color:#0c1a2b
  classDef amber fill:#f59e0b,stroke:#b45309,color:#1c1917
  classDef green fill:#22c55e,stroke:#15803d,color:#052e16
  classDef red fill:#ef4444,stroke:#b91c1c,color:#ffffff
  class m purple
  class t sky
  class b amber
  class d green
```

- Questions about using this repository as a GitHub template
- Bugs in the published package, the contracts, the migrations, or the toolchain under `.devenv/`
- Clarifications to CONTRIBUTING and HOW-TO

## What maintainers do not cover

```mermaid
%%{init: {"theme": "base"}}%%
flowchart LR
  x["🚫 not covered"] --> c["custom product logic"]
  x --> t["third-party tools"]
  x --> s["consulting or SLAs"]
  classDef purple fill:#6d28d9,stroke:#4c1d95,color:#ffffff
  classDef lilac fill:#a78bfa,stroke:#6d28d9,color:#1e1b4b
  classDef sky fill:#38bdf8,stroke:#0369a1,color:#0c1a2b
  classDef amber fill:#f59e0b,stroke:#b45309,color:#1c1917
  classDef green fill:#22c55e,stroke:#15803d,color:#052e16
  classDef red fill:#ef4444,stroke:#b91c1c,color:#ffffff
  class x red
  class c,t,s amber
```

- Custom product logic you add after renaming the template
- Third-party tools outside the documented toolchain
- Private consulting or SLA response times

There is no paid support channel for this repository.
