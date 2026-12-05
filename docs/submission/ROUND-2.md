# Unfog - Round 2 MVP review summary

## Product and users
Unfog converts incomplete client requests into editable, evidence-backed briefs for freelancers, designers, project managers and small agencies. Explicit requirements, unclear wording and unresolved decisions are separated rather than inventing scope.

## Completed workflow
Paste one request; retain exact original text; review three decision groups and source evidence; edit the checklist and draft; review client questions; append a clarification and reanalyse; copy or export Markdown. Session-only by default, optional local persistence. No login or integrations.

## Technology
Vanilla HTML/CSS/JavaScript, BriefCompiler and aggregation engine, Node.js 22, Ollama/Qwen 3.5 0.8B, schema-constrained classification and conservative guards. Public Render static preview uses rules only and blocks network connections with CSP. Local API accepts loopback and same-origin JSON; failed inference is review-only. Git/GitHub, Node test runner, Python, Playwright, Edge. Earlier external-corpus experiments are research only; raw data and weights are excluded.

## Verification (5 December 2026)
158/158 automated tests; five repeated authored live Qwen workflows, 10/10 analyses, 16/16 initial and 21/21 post-clarification matches, zero extra or labeled forbidden confirmations. Median 859.5 ms, maximum 2391 ms. Nine public HTTPS browser checks passed. Not independent accuracy or business impact evidence. No second physical machine test; 0/100 human-adjudicated acceptance briefs.

## Changes from Round 1
Next.js/FastAPI plans simplified to dependency-light JavaScript and Node/Ollama. BriefCompiler implemented. ClientTwin, AmbiguityLab, ScopeGuard and ScopeDNA Core remain planned. No full orchestration, graph, formal proof or hosted AI claim.

## Three planned Round 3 improvements
1. Evidence-locked approval compiler: >=95% precision and recall, zero forbidden confirmations and inference errors on at least 100 independent full-brief acceptance cases.
2. ClientTwin and AmbiguityLab: compare plausible interpretations, challenge assumptions and generate evidence-linked questions without confirming hypothetical scope.
3. ScopeDNA and ScopeGuard: reviewed baseline change tracking and conflict/dependency checks after the compiler acceptance gate.

## Contribution and integrity
Solo participant, Team Outlier: project direction, design decisions, review, integration and submission responsibility. Significant ChatGPT-assisted engineering, code generation, testing, research and documentation. Existing prototype and research predate Round 2. Preserve history, disclose pre-window work and obtain organiser eligibility confirmation. Judge-accessible repository access pending. No primary interviews or independent human annotations completed. No submission filed.

Basis: organiser selection email (4 December 2026), BriefReady Problem Statement and General Rules, Round 1 proposal, release e44d9ba and deployment verification. [Original five-page review PDF](Unfog_Round_2_MVP_Report.pdf).
