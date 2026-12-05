# Unfog engineering instructions

Preserve prior checkpoints; frontend visual design frozen at v0.15. No GitHub push or deployment without user authorization. Node.js local HTTP server, vanilla browser UI, local Ollama; default clause adapter, experimental semantic and admission flags are opt-in. Treat client text as untrusted, preserve exact source spans, never invent confirmed scope or promote uncertain input. Do not expose credentials or send client sources to external model providers.

Run `node --test tests/*.test.js`; the main browser test is `python tests/browser_test.py` (requires Playwright and Chromium; mocks API/clipboard). Native Edge checks require Windows and local Ollama. Use separate development and held-out data, record hashes and real model digests, distinguish binary sentence detection from atomic full-brief extraction. ScopeGuard remains gated until independent full-brief review demonstrates >=95% precision and recall with zero forbidden confirmations and no inference errors. Do not report production readiness from unit tests or a synthetic benchmark. Preserve rollback checkpoints and record failed and pending verification.

v0.21: Automatic Qwen failure is review-only, including enabled semantic/admission stage failures. Never route a failure through confirming rule-based output. Preserve explicitly selected offline mode as a labeled baseline. The v0.21 prompt experiment is not promoted; v0.20 opt-in verifier remains unchanged. RFI binary labels and product-scope commitment differ; do not tune until binary labels masquerade as product approval. Obtain independent full-brief annotations before release gates can pass.

## v0.22 structured admission candidate
- `UNFOG_EXPERIMENTAL_STRUCTURED=1 node server.js` selects the experimental five-dimension classifier and bounded whole-parent recovery. Without the flag the existing default and v0.20 opt-in paths are unchanged. Structured mode takes precedence over the older admission flag. All admitted records must have exact UTF-16 source spans, coherent obligation/actor/commitment/relevance/field, and pass final reconciliation. Uncovered parent recovery must not override explicit exclusions or a specific downgraded decision. Do not relax deterministic guards solely to improve binary benchmark metrics.
- The real 3B model returned no confirmations on the frozen 40-statement PURE binary test; recall 0%, precision undefined. Do not promote structured mode or integrate ScopeGuard. See `verification/v022/validation.json`. This test is not full-brief adjudication.
- `node verification/v022/run-full-briefs.cjs gold.json EXPECTED_SHA256 new-output-directory` is the acceptance runner. Requires >=100 uniquely sourced, independently adjudicated briefs, immutable gold and exact source evidence. It records model/file hashes and per-case predictions; human provenance and semantic review remain mandatory. Do not create synthetic gold and call it independent.

## v0.23 staged candidate
- `UNFOG_EXPERIMENTAL_STAGED=1 node server.js` selects five independent flat-schema model judgments and the unchanged structured gate. Do not promote: self-authored 12-example diagnostics gave 36/60 correct axis labels versus 14/60 for nested inference. Commitment remains especially weak. No partial-stage confirmations; recovered candidates require all five valid judgments, existing deterministic checks and reconciliation.
- `node verification/v023/run-full-briefs.cjs gold.json EXPECTED_SHA256 new-output-directory` requires 100 independently adjudicated briefs and the staged marker. No independent gold has been obtained. Combined live recovery/holdout submission remained pending on Windows; do not report success or retry the pending side-effecting call. Preserve v0.22 and prior defaults.

## v0.24 binary commitment candidate
- `UNFOG_EXPERIMENTAL_BINARY=1 node server.js` selects the experimental binary-first verifier. The original default remains unchanged. Negative/uncertain commitment never proceeds to confirmation; positives require the conditional, obligation, relevance, actor and field calls plus the unchanged deterministic structured gate. Preserve exact evidence and fail closed on malformed or missing judgments.
- Actor/category use explicit letter-coded choices with concrete actor and category descriptions; do not claim improved accuracy without measured live results. No relaxation of exclusion, conflict or injection safeguards.
- `node verification/v024/run-full-briefs.cjs gold.json EXPECTED_SHA256 new-output-directory` requires independently adjudicated gold for at least 100 unique briefs and the binary admission marker. No synthetic gold may count as independent. ScopeGuard remains locked.

## v0.25 focused experimental candidate
- `UNFOG_EXPERIMENTAL_FOCUSED=1 node server.js` selects the experimental isolated-candidate classifier. The previous flags and default are preserved. Focused mode requires the same structured evidence, commitment, actor, category, and reconciliation gates; no automatic confirmation on invalid judgment.
- Live focused inference failed: 0/11 known FNFC misses and 0/10 positive PURE statements confirmed; precision undefined on the balanced 20-case sample. v0.24 comparison recovered 1/11 known misses and confirmed 1/10 positive PURE statements with no binary false positives. Neither is full-brief semantic accuracy. Do not promote either experiment, and do not interpret zero predictions as 100% precision.
- Run `node verification/v025/run-full-briefs.cjs gold.json EXPECTED_SHA256 new-output-directory` only with permission-cleared, independently adjudicated gold. It checks the focused marker. Human independence and semantic correctness need separate verification. No gold received; ScopeGuard remains locked. Raw external corpus files and remote reports remain in Windows validation storage. See `verification/v025/validation.json` and `benchmark-method.md`.

## v0.26 trained detector investigation
- Stop prompt-only iteration. The offline supervised experiment is under `verification/v026/`; it is not wired to the runtime. Train from checksum-verified published labels, group related documents, fit all transformations on training data, and freeze the selected configuration before evaluating held-out documents.
- Binary requirement detection is not full-brief semantic approval. The v0.26 training experiment failed the target. Do not use the holdout to select or tune a released model. Preserve historical model experiments and the frozen frontend. Do not load untrusted serialized model files.
- ScopeGuard remains gated on genuine independent full-brief annotations and the prior acceptance thresholds.

## v0.27 compact pretrained detector
- Offline BERT Tiny research is in `verification/v027/`; the runtime is unchanged. Fully fine-tuned 4.39M parameters on Windows CPU. Held-out precision 36.77%, recall 66.58% on two reserved document families; no promotion. Keep the selected weights and raw report for audit; never tune against the reserved test families.
- Approval preparation requires permission-cleared, independently adjudicated full briefs and disjoint training/validation/acceptance families. At least 100 acceptance briefs, separate from training, are required. Metadata is not proof of human independence. No approval model trained; no human gold obtained. ScopeGuard stays locked. No GitHub push, deployment, or cosmetic changes.

## v0.28 controlled MiniLM experiment
- Research only: `verification/v028/research.py` uses pinned all-MiniLM-L6-v2 frozen embeddings, a standard logistic head, a training-only out-of-fold hard-negative-weighted head, and same-split lexical control. No runtime integration or approval-status promotion.
- New held-out document families are reserved, never used for training or threshold selection. Preserve the raw Windows report, frozen split and pretest hashes. Standard MiniLM reached 70.37% precision / 77.55% recall, weighted MiniLM 68.99% / 74.15%; neither passes. Retire the measured holdout from future release acceptance; do not repeatedly tune on it.
- Independent full-brief approval data remains unavailable. ScopeGuard locked pending human adjudication and all acceptance gates. No push or deployment.

## v0.29 partial MiniLM research
- `verification/v029/partial.py` compares frozen and last-layer trainable MiniLM with identical linear-head setup and two-epoch schedule. Keep prior test families excluded; reserve WARC and fishing families for this binary detection run. No threshold or checkpoint tuning on held-out results.
- The public data-source screening in `verification/v029/source-screen.md` does not establish independent approval annotations. Require permission-cleared human-reviewed source/evidence pairs and a separate 100-brief acceptance partition. Do not promote experimental results or unlock ScopeGuard; frontend and server remain unchanged.

## v0.30 — human annotation collection tooling
- Prioritize independently authored, permission-cleared full briefs and real independent human annotations; no new proxy-detector experiments. `verification/v030/reviewer.html` is an isolated offline review interface, not part of the Unfog runtime. Preserve UTF-16 exact spans, decision qualifiers, and blinded review. Its outputs must pass v020 intake and v027 data checks; provenance and human independence require external verification. No automatic labels.
- See `verification/v030/README.md` and `source-collection-form.md`. Run `node --test tests/*.test.js` and `python verification/v030/test_reviewer_browser.py`. System Chromium in-memory UI test passed; native Windows local-file launch remains unverified. 0/100 independent acceptance briefs. No approval model trained or acceptance benchmark run; ScopeGuard stays locked. Do not change existing runtime/frontend, push, or deploy without authorization.

## Repository publication
- The user authorized creation of the Unfog GitHub repository and publication to `main`. This supersedes earlier no-push notes for this initial import only; no deployment, public visibility change or future release is authorized by it. Preserve independent validation gates and the frozen frontend.
- Never commit private client briefs, completed human review packets, consent records, credentials, downloaded external corpora, model weights, caches, or private machine state. Keep research evidence in aggregate reports and test fixtures that are cleared for sharing.

## Windows historical consolidation (2026-12-05)
- User authorized the historical archive push to main. See archive/windows-20261205/inventory.json for source fingerprints, disposition and limitations. Archived research scripts are inactive; do not execute older patch or benchmark scripts without checking their dependencies and paths.
- Raw corpora, model weights, private data, encoded transfer payloads and browser profiles remain local. Only aggregate reports and eligible historical source were imported. Proposal PDFs remain local pending permission/content review. No frontend/runtime change, no deployment and no change to the ScopeGuard gate.

## Verified BriefCompiler MVP consolidation (2026-12-05)
- User authorized this MVP push to main and deployment preparation only. No public visibility change or deployment. Runtime changes are bounded suggestion guards, explicitly reapproved deadlines, mandatory paired fields and standalone heading exclusion; no visual redesign, new AI module or model promotion. Original source is preserved.
- Run Node unit tests including verification/mvp/static-demo.test.cjs, then verification/mvp/test-live-five-case-pilot.py with a new output directory, and build/test the static artifact following verification/mvp/README.md. Release evidence: verification/mvp/release-validation.json. Five repeated authored cases: 16/16 initial and 21/21 post-clarification matches, zero labeled forbidden confirmations; 158 automated tests, nine static browser checks. Not independent human acceptance.
- The reviewer direct-file Edge test passed after explicit UTF-8 test decoding; actual human collection remains 0/100. ScopeGuard remains locked. Only deploy the four-file static artifact as a rule-based preview over HTTPS. Never expose the loopback Ollama server, historical archive or private research data. Public live AI, separate-machine acceptance and submission remain unverified.

## Repository organization and live deployment (2026-12-05)
- User authorized cleanup and publication of eligible deployment/submission evidence to main. Preserve historical files and original README/import manifest; see docs/validation/historical/moves.json. No history rewriting. New generated legacy benchmark outputs go to ignored local-data/verification.
- Public Render static preview https://unfog-briefready.onrender.com deploys e44d9ba; autoDeploy off. Nine public HTTPS browser checks passed; four matching assets after newline normalization; five internal paths returned 404. See docs/deployment/public-verification.json. This supersedes older deployment-pending notes without altering historical evidence.
- Public preview is rules-only; never expose the loopback server. ScopeGuard stays locked. Review submission eligibility and private repository access before submission. No visibility change or submission authorized. Preserve exact PDF bytes.

## ClientTwin isolated candidate (2026-12-05)
- ClientTwin is an opt-in, deterministic advisory module at modules/clienttwin.cjs, not a deployed feature or client-belief prediction. See CONTEXT.md and verification/clienttwin/README.md. Never write hypothetical alternatives into confirmed scope, the checklist or draft. Validate exact source spans; missing evidence must be null. No external network or persistence in this module.
- Targeted tests 12/12, combined tests 170/170; real upstream Ollama pilot 4/5, six inference calls completed. CT05 upstream confirmed vague scalability as Deliverable, reproduced live; integration remains blocked. Preserve existing frontend and runtime. No promotion, push or deployment without authorization. ScopeGuard independent acceptance gate unchanged.

## ClientTwin quality classification follow-up
- Default Qwen adapter has a bounded standalone quality-aspiration guard before product classification. Preserve measurable acceptance criteria and substantive product/feature requests. Four targeted quality tests and 174 combined tests passed. Identical five-case ClientTwin fixture and model digest: 5/5, six upstream calls. See verification/clienttwin/quality-fix-validation.json. Original failing report retained. No frontend integration, push or deployment. ScopeGuard gate unchanged.

## ClientTwin local workspace integration
- Dedicated local browser advisory panel, same deterministic module, no additional inference or confirmed-scope writes. Uses existing actual-client-answer reanalysis; source jumps and clipboard verified. Local server serves only the explicit ClientTwin script route; static build strips that script and standalone stays unchanged. 5/5 repeated browser cases, 6 upstream calls, 174 automated and 9 static browser checks passed. Evidence: verification/clienttwin/browser-validation.json. No deployment or push. ScopeGuard independent acceptance remains locked.

## ClientTwin lifecycle follow-up
- Eight native lifecycle checks passed, including opt-in storage, cross-tab protection, explicit erasure and real unavailable-model fallback/recovery. Test and report: verification/clienttwin/test-lifecycle.py and lifecycle-validation.json. Initial harness tag was invalid; corrected without production changes. Frozen fixture LF is pinned via .gitattributes. Keep public static preview and standalone unchanged, and ScopeGuard locked.

## AmbiguityLab isolated candidate
- Read-only deterministic advisory engine at modules/ambiguitylab.cjs; exact evidence and clarification questions, bounded patterns for explicit alternatives, scalar and feature conflicts, vague expectations and assumptions, unresolved payment provider. Never treat findings as approved scope or formal conflict proof. 18 module tests and 192 combined tests passed; five authored live cases, six upstream Qwen calls, eight expected initial findings. See verification/ambiguitylab/validation.json. No UI integration, push or deployment. ScopeGuard remains locked.

## AmbiguityLab local workspace integration
- Local-only deterministic advisory tab shares the existing compiler result, source viewer and actual-answer flow. Multiple exact nonoverlapping spans can be highlighted together. No scope mutation or additional inference for advisory generation; static four-asset build excludes both advisory scripts. Five repeated browser cases, six upstream Qwen calls, eight expected findings, 192 automated tests, nine static browser checks and five ClientTwin browser regressions passed. Evidence: verification/ambiguitylab/browser-validation.json. No push/deployment; project lifecycle and failure recovery for AmbiguityLab pending. ScopeGuard remains locked.

## AmbiguityLab lifecycle follow-up
- Eight native lifecycle checks passed, including stale paired evidence prevention, project switching, opt-in storage, cross-tab protection, explicit erasure and real unavailable-model fallback/recovery. Test and evidence: verification/ambiguitylab/test-lifecycle.py and lifecycle-validation.json. Prior browser-verified runtime fingerprints unchanged. Public static preview and standalone unchanged; ScopeGuard remains locked.
