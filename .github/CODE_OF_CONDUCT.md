# Code of Conduct

## 🗂️ Table Of Contents

- [Code of Conduct](#code-of-conduct)
  - [🗂️ Table Of Contents](#️-table-of-contents)
  - [🤝 Expected behavior](#-expected-behavior)
  - [⛔ Unacceptable behavior](#-unacceptable-behavior)
  - [🌐 Where this applies](#-where-this-applies)
  - [📣 How to report](#-how-to-report)
  - [⚖️ What maintainers may do](#️-what-maintainers-may-do)

## 🤝 Expected behavior

```mermaid
%%{init: {"theme": "base"}}%%
mindmap
  root((🤝 expected))
    🙂 respect
    🎯 focus on the work
    💬 constructive review
    🙏 accept correction
```

People who use this repository are expected to:

- Assume good intent and stay on the technical topic.
- Disagree about code, types, and design without attacking the person.
- Give newcomers enough context to follow the next step.
- Accept a maintainer decision on scope after the discussion is heard.

## ⛔ Unacceptable behavior

```mermaid
%%{init: {"theme": "base"}}%%
flowchart LR
  x["⛔ unacceptable"] --> h["harassment"]
  x --> a["personal attacks"]
  x --> d["doxxing"]
  x --> s["spam or trolling"]
  classDef purple fill:#6d28d9,stroke:#4c1d95,color:#ffffff
  classDef lilac fill:#a78bfa,stroke:#6d28d9,color:#1e1b4b
  classDef sky fill:#38bdf8,stroke:#0369a1,color:#0c1a2b
  classDef amber fill:#f59e0b,stroke:#b45309,color:#1c1917
  classDef green fill:#22c55e,stroke:#15803d,color:#052e16
  classDef red fill:#ef4444,stroke:#b91c1c,color:#ffffff
  class x red
  class h,a,d,s amber
```

The following are not accepted in this repository:

- Harassment, insults, or personal attacks.
- Publishing someone's private information (doxxing), including private contact details they did not post here.
- Sexual language or imagery aimed at another person.
- Spam, advertising, or repeated posting after a maintainer asks you to stop.
- Deliberately disrupting issues, pull requests, or reviews.

A strong technical critique is fine. A critique of the person is not.

## 🌐 Where this applies

```mermaid
%%{init: {"theme": "base"}}%%
flowchart LR
  coc["🌐 this code"] --> i["🐛 issues"]
  coc --> p["🔀 pull requests"]
  coc --> r["👀 reviews"]
  coc --> o["📣 project spaces"]
  classDef purple fill:#6d28d9,stroke:#4c1d95,color:#ffffff
  classDef lilac fill:#a78bfa,stroke:#6d28d9,color:#1e1b4b
  classDef sky fill:#38bdf8,stroke:#0369a1,color:#0c1a2b
  classDef amber fill:#f59e0b,stroke:#b45309,color:#1c1917
  classDef green fill:#22c55e,stroke:#15803d,color:#052e16
  classDef red fill:#ef4444,stroke:#b91c1c,color:#ffffff
  class coc purple
  class i,p,r,o sky
```

This policy covers every public and private space for this repository:

- Issues and issue comments
- Pull requests, review comments, and commit messages
- Discussions, if they are enabled later
- Private vulnerability and conduct reports sent to maintainers about this repository

It does not govern other repositories. Each of those has its own policy.

## 📣 How to report

```mermaid
%%{init: {"theme": "base", "themeVariables": {"actorBkg": "#6d28d9", "actorTextColor": "#ffffff", "actorBorder": "#4c1d95", "signalColor": "#0ea5e9", "signalTextColor": "#1e1b4b", "noteBkgColor": "#f59e0b", "noteTextColor": "#1c1917", "noteBorderColor": "#b45309"}}}%%
sequenceDiagram
  actor R as 🙋 Reporter
  participant G as 🔒 private Security tab
  actor M as 🧑‍🔧 Maintainers
  R->>G: private report
  G->>M: review
  M-->>R: reply and next steps
```

Do not open a public issue for a conduct report. A public thread spreads the harm and is hard to delete later.

1. Read `.github/SECURITY.md`.
2. Open the repository **Security** tab.
3. Choose **Report a vulnerability**.
4. In the private form, say this is a conduct report, who was affected, where it happened (link or quote), and what you want maintainers to do.

If you are reporting your own mistake, you may edit or delete your comment and reply once to acknowledge it. You do not need a private report for that.

## ⚖️ What maintainers may do

```mermaid
%%{init: {"theme": "base"}}%%
flowchart LR
  w["⚠️ warning"] --> e["✂️ edit or remove content"] --> t["⏸️ temporary ban"] --> b["⛔ permanent ban"]
  classDef purple fill:#6d28d9,stroke:#4c1d95,color:#ffffff
  classDef lilac fill:#a78bfa,stroke:#6d28d9,color:#1e1b4b
  classDef sky fill:#38bdf8,stroke:#0369a1,color:#0c1a2b
  classDef amber fill:#f59e0b,stroke:#b45309,color:#1c1917
  classDef green fill:#22c55e,stroke:#15803d,color:#052e16
  classDef red fill:#ef4444,stroke:#b91c1c,color:#ffffff
  class w amber
  class e sky
  class t purple
  class b red
```

Maintainers may, depending on severity and history:

1. Warn the person in the thread or in a private reply.
2. Edit, hide, or delete the content.
3. Lock the thread.
4. Block the person temporarily or permanently from the repository.

Maintainers will tell the reporter what action they took when it is safe to do so. They will not publish the private report.
