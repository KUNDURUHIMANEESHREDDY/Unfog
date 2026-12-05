# Unfog

**Turn vague project requests into reviewable, evidence-backed briefs.**

Unfog helps freelancers and software teams clarify deliverables, requirements and open decisions before committing to scope. It preserves the original request and produces an editable draft, a checklist and client questions.

[Live demo](https://unfog-briefready.onrender.com) | [Local AI setup](verification/mvp/README.md) | [Deployment](docs/deployment/README.md) | [Validation](verification/mvp/release-validation.json) | [Round 2 materials](docs/submission/README.md) | [MVP report (PDF)](docs/submission/Unfog_Round_2_MVP_Report.pdf)

> **MVP:** Public rule-based preview is live. Local AI runs Qwen through Ollama. Extracted requirements are candidates for human review, not client approval. ClientTwin is available in the local workspace as a deterministic, read-only advisory panel. AmbiguityLab is also available locally for evidence-linked potential conflicts and assumptions. ScopeDNA tracks reviewed baseline revisions locally, with opt-in history storage and explicit identity mapping. ScopeGuard provides local advisory scope-risk assessment; automated approval remains locked.

## Features

- Paste a request and preserve its exact wording.
- Separate confirmed candidates, unclear wording and missing decisions.
- Inspect source-linked evidence, an editable deliverables checklist and client questions.
- Edit, copy and export a Markdown brief.
- Append client clarifications and reanalyse.
- Compare hypothetical interpretations in the local ClientTwin panel, inspect evidence and copy clarification questions without changing scope.
- Review potential conflicts and assumptions in AmbiguityLab, highlight paired evidence and copy clarification questions without changing scope.
- Compare reviewed scope baselines, map rewritten requirements and inspect revision history in ScopeDNA.
- Inspect prioritized ScopeGuard risks, baseline/current evidence and dependency candidates without approving changes automatically.
- Work without login; session-only storage by default, optional local persistence.

## Quick start

Requirements: Node.js 22+ and [Ollama](https://ollama.com/) for local AI.

### Local AI

    ollama pull qwen3.5:0.8b
    node server.js

Open http://127.0.0.1:8000 and choose **Qwen (local Ollama)**. Start Ollama first if it is not running. The API is loopback-only; do not expose it publicly. Avoid experimental flags for the verified default workflow.

### Offline

Open **Unfog.html** directly. No server or model is required. This edition is rule-based.

### Static deployment

    node verification/mvp/build-static-demo.cjs public-demo

Use a new output directory and publish only its four allowlisted assets over HTTPS. The preview is rule-based, does not invoke Ollama and blocks network connections through CSP. See [deployment notes](docs/deployment/README.md).

## Architecture

    Pasted request
        |
    Browser workspace
        |-----------------------|
    Rules-only extraction    Local Node API
        |                       |
        |                  Ollama / Qwen
        |                       |
        |                  Schema + guards
        |-----------------------|
                  |
        Shared BriefCompiler / engine
                  |
        Confirmed | Unclear | Missing
                  |
        Editable brief / checklist / questions
                  |
        Copy, export or clarify and reanalyse

The local AI path is optional; public visitors use rules. Failed local model verification yields review-only output rather than confirming unsupported scope.

## Repository map

| Path | Purpose |
|---|---|
| index.html, app.js | Browser workspace |
| engine.js, modules/briefcompiler.js | Shared extraction and aggregation |
| server.js, modules/qwen-clause.cjs | Loopback API and default AI adapter |
| Unfog.html | Standalone offline edition |
| modules/clienttwin.cjs | Local deterministic advisory engine |
| modules/ambiguitylab.cjs | Local read-only ambiguity analysis |
| modules/scopedna.cjs, modules/scopedna-view.js | Reviewed identity, revisions and local comparison view |
| modules/scopeguard.cjs, modules/scopeguard-view.js | Advisory risk engine and local dashboard |
| modules/ | Default and opt-in research adapters |
| tests/ | Regression and browser checks |
| verification/mvp/ | Reproducible MVP build, tests and release evidence |
| verification/clienttwin/ | ClientTwin tests and lifecycle evidence |
| verification/ambiguitylab/ | AmbiguityLab tests and lifecycle evidence |
| verification/scopedna/ | ScopeDNA tests and lifecycle evidence |
| verification/scopeguard/ | ScopeGuard tests and lifecycle evidence |
| verification/v018/ ... v030/ | Versioned research and reviewer tooling |
| docs/ | Deployment, submission and validation documentation |
| research/ | Independent human-data acquisition toolkit |
| archive/ | Preserved historical source, README and import records |

New generated legacy benchmark outputs belong in ignored local-data/verification/ or a separate output directory. [Historical artifact index](docs/validation/historical/INDEX.md) and [original engineering README](archive/README-history-through-mvp.md) preserve provenance.

## Verification

    node --test tests/*.test.js verification/mvp/static-demo.test.cjs

For browser and local AI verification, install Python Playwright and use Microsoft Edge on Windows. Follow the [MVP instructions](verification/mvp/README.md).

| Measured release evidence (5 Dec 2026) | Result |
|---|---:|
| Automated tests | 158/158 |
| Repeated authored live workflows | 5/5 |
| Local Qwen analyses | 10/10 |
| Initial expected requirement matches | 16/16 |
| Post-clarification expected matches | 21/21 |
| Labeled forbidden / extra confirmations | 0 / 0 |
| Median live analysis latency | 859.5 ms |
| Public HTTPS browser checks | 9/9 |

Latest local ClientTwin candidate: 174 automated tests, five repeated browser cases (six live Qwen analyses), eight lifecycle checks, and nine static-preview regression checks. See [ClientTwin verification](verification/clienttwin/README.md). The live public deployment remains the earlier rules-only MVP.

Latest local AmbiguityLab candidate: 192 automated tests; five repeated browser cases (six upstream Qwen analyses), eight lifecycle checks and nine static-preview checks. See [AmbiguityLab verification](verification/ambiguitylab/README.md). Findings are bounded advisory heuristics, not verified contradictions.

Latest local ScopeDNA candidate: 211 automated tests, five repeated revision pairs (ten real Qwen analyses), 11 lifecycle checks, five cases each for ClientTwin and AmbiguityLab regression, and nine static-preview checks. See [ScopeDNA verification](verification/scopedna/README.md). Histories follow opt-in unencrypted storage, are omitted from backup export, and reviewer names are self-declared.

Final local five-module consolidation: 224 automated tests, 20 repeated module browser scenarios (30 successful upstream Qwen analyses), ten ScopeGuard lifecycle checks and nine static-preview checks. See [ScopeGuard verification](verification/scopeguard/README.md). Risk output is advisory and on demand, with no extra inference or risk persistence.

Bounded development regressions, **not independent approval accuracy**. Hosted AI and separate-machine verification remain outstanding. No broad business-impact or production-readiness claim.

## Privacy, security and research limits

The public site has no model API or sign-in requirement. The local API restricts host and origin; pasted text is treated as untrusted. Keep private briefs, consent records, credentials, raw corpora, weights, caches and reviewer returns outside Git. A comprehensive security audit has not been established.

ScopeGuard automated approval remains locked pending at least 100 independently adjudicated full briefs, >=95% confirmed precision and recall, zero forbidden confirmations and inference errors. Current independent acceptance count: 0/100. Earlier proxy detector experiments are not production models.

## Roadmap

1. Independently validated evidence-locked approval compiler.
2. Broader semantic validation of ClientTwin and AmbiguityLab.
3. Broader ScopeDNA and advisory ScopeGuard validation; automated approval remains gated by independent human adjudication.
4. Separate-device verification, comprehensive security review and submission eligibility confirmation.

## Project and submission

CodeAstra India 2026, BriefReady challenge, Team Outlier (solo). Significant ChatGPT-assisted development, testing and documentation. Prior prototype work predates the Round 2 window; organiser eligibility confirmation and judge-accessible source access remain pending. See [submission review materials](docs/submission/README.md). History is preserved; no final submission filed.

Engineering instructions: [AGENTS.md](AGENTS.md). Review third-party licenses before redistributing research data or model artifacts.

## Screenshots

<details>
<summary>View application screenshot</summary>

![Unfog public preview of the brief-review workspace](docs/deployment/public-demo-screenshot.png)

</details>
