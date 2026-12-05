# Unfog

**Source-grounded client brief compiler and independent review toolkit.**

Current checkpoint: v0.30 candidate. Unfog turns unclear software requests into editable structured briefs with confirmed requirements, unclear decisions, missing information, exact evidence, deliverables and client questions. The product UI is frozen; the current default is the local clause adapter. Experimental semantic classifiers are research-only.

## Getting started

- Open `Unfog.html` for standalone offline rules.
- For local AI, install Node.js 22+ and Ollama, run `ollama pull qwen3.5:0.8b`, then `node server.js`. Open `http://127.0.0.1:8000`.
- Run `node --test tests/*.test.js`. Python browser checks require Playwright and Chromium.
- Open `verification/v030/reviewer.html` for independent review. Read `research/human-data-acquisition/START-HERE.md` before collecting permission-cleared data.

## Validation status

This is a research candidate, not a production release. Independent full-brief adjudication remains 0/100. ScopeGuard remains locked until confirmed precision and recall are both at least 95%, with zero forbidden confirmations and zero inference errors on independent full briefs. Historical binary requirement benchmarks do not establish approval accuracy. No deployment has been performed.

## Repository contents

The latest cumulative source tree includes prior experiments, tests, validation summaries, annotation tools and the human-data acquisition kit. Raw third-party corpora, local model artifacts, private contributor data, credentials and machine caches are excluded. Historical notes below retain their original checkpoint status and should not be read as the current release status.

---

## Historical engineering checkpoints

# Unfog v0.6 — editorial workspace

Frontend-only checkpoint. New cream-and-forest design, local serif typography, interactive status cards, readiness ring and stacked requirement distribution. Formatting controls insert Markdown; the formatted preview supports headings, lists, checklists, emphasis and inline code as text-safe DOM nodes. It deliberately does not render arbitrary HTML or clickable Markdown links. Source classifications remain unchanged; copies and Markdown exports use the exact edited text. Draft data is session-only. No new AI engines, deployment, GitHub push, or Windows transfer.

33/33 existing Node tests and all three Chromium suites passed (`tests/browser_test.py`, `tests/ui_test.py`, `tests/editor_ui_test.py`). Clipboard and Qwen browser boundaries are mocked. Five viewport widths and reduced-motion mode verified. Engine, server and all module files are byte-identical to v0.5. Visual preference and actual live browser-to-Ollama acceptance remain open.

To run: open `Unfog.html` for offline rules or run `node server.js` and open `http://127.0.0.1:8000` for local Qwen.

## Previous checkpoints

# Unfog v0.5 — frontend-only checkpoint

Redesigned the responsive Brief Studio with navy/slate styling, a new mark, empty-state illustration, three-step workflow, decision cards, evidence filters, exact source-span highlighting, keyboard-accessible tabs, reduced-motion handling and a mode-sensitive input counter. Existing request analysis, revalidation, draft editing, copying and Markdown export remain intact. No changes to engine.js, server.js or any extraction modules (byte-for-byte comparison against v0.4). ScopeGuard is unchanged. No GitHub push or deployment.

Verification: 33/33 existing Node tests; existing Chromium regression and dedicated UI tests passed. UI tests cover filter counts, exact highlighting and clearing, keyboard navigation, progress states, mode counter, reset and horizontal-overflow checks at 320/390/768/1024/1440px. Browser model responses and clipboard are mocked; no new live Ollama end-to-end claim. Screenshots are from Chromium using the offline sample. The standalone HTML uses the offline mode; to use Qwen run `node server.js` with local Ollama and the model installed, then open http://127.0.0.1:8000. Current build is saved in the local chat workspace, not copied to the Windows laptop.

# Unfog v0.4 — BriefCompiler live validation checkpoint

The current default local server uses `modules/qwen-clause.cjs` (source-clause IDs, fixed JSON schema, deterministic typing and conservative exclusions). The original v0.3 two-pass adapter remains available in `modules/qwen.js` for historical regression tests. The old second pass was removed because it rejected valid clauses and returned incomplete verdict arrays in live testing. This is a hybrid candidate extractor, **not** independent semantic verification.

Live Windows results with Qwen 3.5 0.8B Q8_0: original two-pass reproduction 0/26 matched, 6/12 completed; revised adapter 26/26 on the original 12 fixtures and 31/31 on the separate 12 fresh fixtures, zero unmatched or forbidden confirmations by the phrase/field proxy. The fresh fixtures were inspected before the fix and are not a blind holdout. Full raw reports are in `C:\Users\himan\Downloads\Unfog-live-validation` on the Windows device. `live-qwen-validation-v0.4.json` records observed summaries, raw clause labels, timings and matching adapter hashes. The 33 unit tests and Chromium mocked workflow passed. Full browser-to-live-Ollama acceptance and broader blinded evaluation remain pending. No ScopeGuard change or GitHub push.

Run `node server.js` with Ollama already running and the default model installed. Select Qwen mode at http://127.0.0.1:8000. Run `node --test tests/*.test.js`, `node tests/live_benchmark.js unfamiliar`, and `node tests/live_benchmark.js holdout`. The benchmark now defaults to the revised clause adapter. Long or compound requests may require further extraction logic; >40 clauses fail closed. Human review is required.

## Historical v0.3 / v0.3.1 notes (superseded where applicable)

# Unfog v0.3 — BriefCompiler / local Qwen adapter

Local-only checkpoint. The v0.2 deterministic baseline is preserved separately. No GitHub push or public deployment. The official Round 2 build window opens December 5, 2026 at 10:00 IST; check rules regarding pre-window implementation before using the prototype in the competition.

## Run the local AI workspace

Requirements: Node.js 22+, a running local Ollama installation, and a compatible Qwen model that supports structured outputs. Open a terminal in this folder:

```powershell
ollama pull qwen3.5:0.8b
# If Ollama isn't already running, start `ollama serve` in a separate terminal.
node server.js
```

Open http://127.0.0.1:8000 and choose **Qwen (local Ollama)**. The model tag is configurable: in PowerShell, `$env:UNFOG_MODEL='qwen2.5:3b'` before `node server.js` (install that tag first). `UNFOG_PORT` can override the local port. Qwen tag compatibility and actual generation are not verified in this environment; the default tag was chosen as a lightweight starting point, not as a validated best model.

The standalone `Unfog.html` supports offline rules without Node. Qwen needs the local server; it falls back visibly if unavailable. No cloud credentials or external API service is required. Requests are sent only to the local process and Ollama when Qwen mode is explicitly selected. The server doesn't store requests; Ollama runtime logging/configuration is outside this app's control. No database or history.

## Implemented in this checkpoint

- Real Ollama `/api/chat` HTTP adapter, JSON schema output, bounded timeouts, extraction followed by a second same-model review. Client text is data in JSON, never a system instruction. No tools or external actions.
- Exact unique quote validation; UTF-16 source offsets computed locally. Invalid schema, missing quotes and ambiguous duplicate matches fail closed. Unclear candidates cannot be promoted by review. Rejected records omitted; uncertain claims downgraded. Second model call is not independent proof of semantic entailment. Rules can still miss contradictions and false claims; require human review.
- Existing aggregation, missing decisions, edit/copy/export and checklist preserved. In Qwen mode the old extra-field keyword matcher does not silently promote new confirmed records.
- Local Node server binds 127.0.0.1, uses a static allowlist, enforces host/origin, JSON content type, size and one concurrent analysis. These are local safeguards, not a full public-server security assessment.
- Visible mode, model tag, elapsed time, and rules-only fallback; exported brief identifies extraction mode. No silent AI success claim. ClientTwin, AmbiguityLab and full ScopeDNA orchestration remain pending.

## Tests and benchmark

```powershell
node --test tests/*.test.js
node tests/live_benchmark.js
```

`tests/unfamiliar.json`: 12 hand-labeled unfamiliar examples with 26 expected requirements and 13 forbidden phrases. These are synthetic evaluation fixtures, not collected client data. The benchmark computes expected phrase/field hits, forbidden promotions and unmatched confirmed records; it does not claim exhaustive ground truth or generalizable accuracy. Model input never contains labels. `live-benchmark.json` reports runtime preflight and measured baseline. Without Ollama, the runner returns exit code 2 and writes a blocked result rather than fabricated scores. The deterministic baseline recovered 5/26 gold phrase/field matches, 0 forbidden promotions, and 2 unmatched confirmed records. The adapter fixture tests use mocked extraction and verification outputs, not actual model inference.

Browser regression: `python tests/browser_test.py` requires Playwright and Chromium (Linux path `/usr/bin/chromium`; adjust for Windows). Chromium tests use mocked clipboard and model API boundary. Actual live model, real clipboard permissions and public incognito access remain unverified.

## Next gate

Install and run Ollama; execute the real benchmark on the default model and a stronger Qwen candidate if needed. Inspect false promotions and unmatched records, improve semantic extraction and repeat on fresh held-out client requests. Do not proceed to the next module or call BriefCompiler complete until real inference quality is demonstrated. No public hosting or GitHub changes until explicitly requested.

## v0.3.1 — benchmark checkpoint

BriefCompiler inference code is unchanged; this checkpoint improves evaluation only. Original fixtures are preserved. `tests/holdout.json` adds 12 fresh synthetic requests (31 labeled requirements). The stricter evaluator uses one-to-one field/phrase matching; unmatched confirmations are counted as proxy false positives, not independently established semantic errors. Full human review is still required. The scorer tracks missed and forbidden claims and includes failed requests in the recall denominator.

Run `node --test tests/*.test.js`, then `node tests/live_benchmark.js unfamiliar` and `node tests/live_benchmark.js holdout` from the project directory. Separate JSON reports include model digest, runtime version when available, per-request records, and timings once live execution succeeds. Blocked runs leave live metrics null. The 29 automated tests passed, but no live Qwen inference took place. The fresh set must remain untuned until a candidate is finalized. Windows setup was attempted using WinGet; installation and model availability were not confirmed. No source or report has been pushed to GitHub.


## v0.7 — Focus studio and scope map

- Use Edit brief → Focus mode to enter the modal writing studio. Escape or Exit focus restores the original editor, selection mode and exact text. Copy/export use the existing draft.
- Scope map shows current records by category, filterable by open or confirmed status. Select a node to inspect evidence and client questions. Dashed connections represent suggested review context, not validated dependencies. No new engine or semantic inference.
- Reduced-motion support, responsive layout and keyboard focus restoration.
- Run `node --test tests/*.test.js` and `python tests/focus_map_test.py` (requires Playwright and Chromium at /usr/bin/chromium). Existing browser suites also passed. Browser tests mock Qwen and clipboard boundaries.
- Backend/engine modules byte-identical to v0.6. No deployment or repository push.

## v0.8 — UI-only checkpoint

- Zoomable, pannable scope canvas with fit, keyboard navigation, Ctrl/Command-wheel and pointer drag. Relationships remain suggested review links.
- Live Markdown document outline with jumps in edit, preview and focus modes.
- Read-only presentation dialog with live review counts, original request and edited document sections; keyboard arrows, Home/End and Escape.
- Reduced-motion-aware workspace transitions.
- 33 unit tests and five Chromium suites passed. Responsive checks at 320, 390, 768, 1024 and 1440 px. Existing model and clipboard browser boundaries mocked. Engine, server and module files byte-identical to v0.7.
- No deployment or GitHub push. No new AI modules. No real touch-device or live browser-to-Ollama testing.

## v0.9 — Canvas and presentation polish (frontend only)

- Click the minimap to center on a region. Center restores the midpoint, Fit restores the view, and Reset node layout restores original positions. Drag category nodes or use Alt + arrow keys on a focused node; links and minimap update as nodes move. Positions survive filter changes in the current analysis only. Nodes may overlap.
- Expand a requirement card to review its source span and clarification details. Classification and source evidence remain unchanged.
- Added H3, numbered lists, blockquotes, inline code, strikethrough, section dividers and simple tables. Safe Markdown rendering is shared by document preview and presentation. Markdown remains the editable source of truth.
- Direction-aware presentation transitions respect reduced motion.
- 33 unit tests and six Chromium suites passed; responsive checks at 320, 390, 768, 1024 and 1440 px. Model and clipboard boundaries are mocked in browser regression. No physical touchscreen or live browser-to-Ollama test.
- Engine, server and all modules are byte-identical to v0.8. Suggested graph links are not verified dependencies. No GitHub push or deployment.

Run `node --test tests/*.test.js` and `python tests/canvas_polish_test.py` (Playwright and Chromium).


## v0.10 — Layout tools and revision desk (frontend only)

Auto arrange places category nodes in a deterministic non-overlapping grid. Toggle 12px snapping for pointer-drop and keyboard node moves. Undo/redo covers manual moves, auto arrangement and reset; Ctrl/Command+Z and Ctrl/Command+Shift+Z or Y while focused on the canvas. Layout history is limited to 60 snapshots and session-only. Filter changes preserve arranged positions. Manual moves can still overlap.

Open Commands or Ctrl/Command+K for searchable keyboard actions. The revision desk compares generated and edited sections, shows added/removed/changed/unchanged states, allows editorial marks and local notes, invalidates changed marks and copies a separate summary. Marks do not alter requirement classification or indicate client approval. Review notes are session-only.

33 engine tests and seven Chromium suites passed, including `python tests/workspace_review_test.py`. Model and clipboard browser boundaries mocked; no real touch device or live browser-to-Ollama validation. Engine, server and modules byte-identical to v0.9. No GitHub push, deployment or laptop transfer.

## v0.11 — local project workspaces and revisions

Use New project, rename the current project and switch tabs. Close project removes its local state and history after confirmation. Save on this browser is off by default; enabling it stores requests, results, notes, layouts and drafts in unencrypted localStorage on that origin. Disabling it removes the two workspace keys and keeps the current session in memory. No cloud sync. Storage is capped at 2,000,000 serialized characters, 12 projects, 20 checkpoints per project (oldest evicted), and 80,000 characters per checkpoint. On quota or storage errors, keep the page open and export important drafts.

Version history: generated and pre-reanalysis/reset checkpoints, manual checkpoints, compare any two snapshots or the current draft, and restore the selected draft after confirmation. Restoring Markdown never changes the underlying analysis or client approval. Large diffs use a bounded block fallback.

Validation: 33/33 unit tests, seven prior browser suites plus the new project-history suite. Chromium navigation to localhost/file was blocked by the test environment, so persistence/reload reconstruction used a simulated Storage API and a new browser page. Real origin storage and multi-tab behavior remain unverified. AI and server files are byte-identical to v0.10.


## v0.12 — Project library

Open Library in the project bar or via the command palette. Search current requests, drafts and saved revisions; filter analyzed or not analyzed projects or those with history. Six built-in intake templates start a blank request and can append editable To be confirmed sections after analysis. Export all projects as an unencrypted JSON backup; import schema-1 backups as copies after validation and confirmation. Imported analysis is historical, not reverified; review marks and checklist ticks are cleared. Imports do not enable storage. The 12-project and 2-million-character limits apply. Onboarding is accessible from the empty state and library. No new AI modules. Tests: 33 unit tests and 9 browser suites passed, including real download and file input; storage simulated due to blocked navigation. See ui-validation-v0.12.json.


## v0.13 — Organized library and settings

Create up to 24 folders and 24 custom templates; move projects, mark favorites, search within title/source/draft/history, and combine filters. Templates support 1–12 unique headings and are review prompts, never evidence. Custom templates used by projects cannot be deleted. Local activity records meaningful project actions (40 events per project, newest 100 displayed), not a tamper-proof log. Settings manage library density, default sort, browser storage consent and backups. Metadata is included in schema-1 backups; imports merge folders and clone conflicting custom template IDs without replacing existing projects or applying imported appearance preferences. Storage remains opt-in and unencrypted. No engine changes. 33 unit tests and 10 Chromium suites passed, including real JSON download/import, simulated storage reload and 20 responsive view checks. See ui-validation-v0.13.json. Run node server.js for local service or open Unfog.html for offline rule mode.


## v0.14 — Appearance and workspace insights (UI only)
- Light, dark and system appearance preferences; quick header toggle.
- Split, review-first and stacked layouts; desktop divider dragging, keyboard resizing, slider and reset. Mobile layout stays stacked.
- Project-library Analytics: project/revision totals, requirement distribution, seven-day retained activity and per-project readiness. All derived from existing local records; readiness remains a heuristic.
- Session notification inbox, read/unread and clear controls; last 50 feedback events. No browser/OS notification permissions.
- Appearance settings persist only if workspace storage is explicitly enabled. Imported backups preserve current device preferences.
- UI regression: 33 engine tests, all ten previous browser suites and new appearance/analytics suite passed; 15 new responsive modal checks. A duplicate canvas reset ID discovered in regression was corrected. Backend files byte-identical. Real-origin storage, live Qwen browser inference, physical touch and full cross-browser accessibility remain unverified.
- No deployment or GitHub push.

Run with `node server.js` for local API support, or open `Unfog.html` for offline rules.


## v0.15 — Frontend freeze candidate

- Integrated landing experience and four-step isolated guided practice.
- Keyboard skip link, focus restoration, visible focus outlines, reduced-motion preferences, and mobile header fixes.
- All 33 unit tests and 12 Chromium suites passed; 18 targeted contrast checks and 20 responsive checks passed.
- Five inline page-load trials: median 98.78 ms. Offline example analysis including UI interactions: median 106.18 ms. HTML 214434 bytes (56597 gzip); 6.04% larger than v0.14.
- Local HTTP route returned 200; browser origin navigation blocked by environment. No full WCAG/Lighthouse certification or live Qwen rerun.
- Engine/server/modules are byte-identical to v0.14. No GitHub push or deployment.

Run `node server.js` then open `http://127.0.0.1:8000` for the local server; open `Unfog.html` for offline mode. Run `node --test tests/*.test.js` for unit tests and `python tests/frontend_freeze_test.py` for the targeted Chromium audit.


## v0.16 candidate — reliability only (not accepted)
The UI, engine aggregation, fallback and server are byte-identical to v0.15. The revised Qwen adapter adds exact-span compound extraction, typed deadline/budget conflict checks, exclusion handling, inherited uncertainty and filtering of detected injected instructions. These are bounded heuristics, not proof of resistance to arbitrary attacks. The original Qwen adapter file is replaced only in this candidate; the frozen v0.15 source remains intact.

Run `node --test tests/*.test.js` (39 passed). Run `node tests/fresh100-v016.cjs` with actual local Ollama to reproduce the synthetic 100-case evaluation. The runner exits nonzero if any gate fails. `--fixtures-only` creates the exact matching fixture file without inference. Windows raw reports and original scripts are in `C:\Users\himan\Downloads\Unfog-live-validation`. The included JSON is an observed summary, not a copy of all remote raw outputs. The 12-case development set was used to tune the adapter; its 35/35 result is not a holdout result. The fresh 100 cases were generated after the candidate was frozen and not used for tuning, but use five repeated templates and were authored by the same assistant, so independent blind real-world evaluation remains open.

**Gate failed:** real Qwen 100/100 completed, 320/340 matched, 100% precision, 94.12% recall, zero forbidden confirmations. The global revocation guard also suppresses unrelated features. Fix by scoping revocations to the affected decision rather than all features, then evaluate on independently authored new cases. Do not integrate ScopeGuard yet.

Windows Edge minimal real-origin storage probe passed set/reload/delete; clipboard failed. The full app is not yet on the laptop. Extract this archive locally on Windows and run `python verification/native_browser_test.py` with Python Playwright, Node and Ollama available. The native test has not yet passed against the actual app. No GitHub push or deployment.

## v0.17 candidate
Targeted feature and scalar conflict resolution; v0.15 UI unchanged. 48 unit tests and mocked browser regression passed. See `verification-v0.17.json` for measured live holdout and native Windows results. Actual Windows runtime and test scripts: Downloads\Unfog-native-v017b; raw benchmark scripts and datasets: Downloads\Unfog-live-validation. Native Edge runner is saved as native-edge-test.cjs on the laptop. One native storage/live Qwen run passed; clipboard and repeatability remain unresolved. Fresh 100 synthetic holdout: 274/320, precision 93.20%, recall 85.625%, zero labeled forbidden confirmations. This is a candidate, not an accepted release. ScopeGuard not integrated.

## v0.18 candidate — atomic extraction and native reliability

- Bounded source-preserving segmentation of coordinated action predicates, shared-predicate lists, numbered bullets and compound product phrasing. Guards retain dependent conditions and uncertainty. Added goal and acceptance wording and contextual classification; not a general-purpose semantic parser.
- Functional frontend fixes only: native clipboard fallback on rejection, storage baseline checks, no redundant writes, and stale-tab protection after opt-out. `index.html`, engine, server and offline rules are unchanged. Standalone HTML embeds the updated app script.
- 56 unit tests and all 12 Chromium suites passed. Native Windows Edge: 3/3 storage, 3/3 real Qwen browser workflow, 3/3 clipboard payload verification (normalizing platform line endings). See the validation report; raw native test and report are saved on Windows at `Downloads\Unfog-native-v018`.
- Live development regression: 304/320 requirements, precision 100%, recall 95%, no labeled forbidden confirmations. Reused v0.17 cases; not a holdout.
- External FNFC functional-requirement positive-only evaluation: 89/100 statements detected; all outputs retained exact source spans. Public independent labels do not cover atomic decomposition or Unfog decision statuses. Raw benchmark and dataset saved at `Downloads\Unfog-live-validation`. Data not redistributed in this archive.
- Full independently adjudicated benchmark remains outstanding; **ScopeGuard is not integrated**. No GitHub push or deployment.

Start local service with `node server.js` and open `http://127.0.0.1:8000`. For offline rules open `Unfog.html`. Verify unit tests with `node --test tests/*.test.js`. Browser regression logs and the local audit are in `verification/v018`.

## v0.19 candidate — experimental semantic decomposition

The v0.15 visual design remains frozen (frontend bytes match v0.18). The default clause adapter fixes an overbroad use of `dropped` in revocation detection. The new `modules/qwen-semantic.cjs` adapter is opt-in because independent evaluation has not passed: set `UNFOG_EXPERIMENTAL_SEMANTIC=1` before `node server.js`. It performs lexical baseline extraction, source-quotation proposal, exact span and context validation, a second model verification pass, then conservative reconciliation. The second pass uses the same model, not independent human judgment. Malformed semantic output falls back to the baseline. This is not a general semantic parser, and some conditional statements remain indivisible by design.

Current measurements: 69/69 unit tests, main Chromium browser regression passed (mocked clipboard and Qwen), 2/11 previously missed FNFC positives recovered on live Qwen (one lexical fix, one semantic recovery), and a new 30-statement independently labeled RFI pilot (15 positive / 15 negative) yielded TP=14, TN=6, FP=9, FN=1, precision=60.87%, recall=93.33% for both corrected baseline and experimental adapter. One parent was semantically split into two accepted atoms; all returned evidence spans matched the input. This is binary detection, not semantic correctness or approval-status validation. Full native tests and other 11 browser suites were not rerun for this checkpoint. ScopeGuard remains gated. See `verification/v019/full-brief-adjudication.md` and the accompanying structural scorer. No independently adjudicated complete briefs were obtained. Live scripts and RFI data remain in Windows Downloads/Unfog-live-validation/v019; original data are not included here. No publication or deployment.

## v0.20 candidate — semantic admission (experimental)

Opt in on Windows PowerShell with `$env:UNFOG_EXPERIMENTAL_ADMISSION='1'` and `$env:UNFOG_ADMISSION_MODEL='qwen2.5:3b-instruct'`, then `node server.js`. Qwen 3.5 0.8B is also supported as verifier. Baseline remains the default. The gate filters confirmed candidates using complete source context; it never promotes unclear records. Inference/schema failures at the admission stage downgrade confirmed candidates. Existing baseline extraction failure still triggers the application's rule-based fallback, which is not covered by the admission classifier. Rejected material can reappear as an unclassified/unclear question in the UI, not a confirmed checklist item. No security certification or universal prompt-injection resistance claimed.

Live external RFI comparison: 40 disjoint normalized statements, balanced 20/20. Baseline precision 59.375%, recall 95%; 0.8B verifier 63.64%/35%; 3B verifier 90%/90%. No admission configuration passed both 95% targets. See verification/v020. Independent full-brief adjudication is still outstanding; the new blinded intake tool supports human labeling but cannot verify human identity or actual reviewer independence. ScopeGuard remains gated. UI assets unchanged; no GitHub push or deployment.

## v0.21 candidate — fail-closed automatic recovery

Automatic Qwen failure now renders a review-only result: exact source and candidate questions, no confirmed records/checklist, zero readiness. The server returns 503 when an enabled semantic or admission stage reports failed verification, rather than rendering that stage's fallback as successful Qwen output. Explicitly selecting offline rule mode remains a separate, labeled baseline; it is not semantic verification. The review-only result type is accepted by workspace validation only with zero confirmed records and readiness. Existing visual design is unchanged; app.js and engine.js changed functionally.

A revised 3B admission prompt is preserved in `modules/qwen-admission-v021-experiment.cjs`, not wired into runtime. It rejected one of the four prior RFI errors, but the final disjoint 14-statement RFI comparison regressed (precision 60%, recall 42.86% vs original prompt 75%, 85.71%). Preserve the original v0.20 opt-in admission verifier; default clause extraction unchanged. The binary RFI labels describe procurement requirements, which need not be committed product scope. No model improvement is established. See `verification/v021/validation.json` for evidence and limits.

No independent full-brief gold labels received. Use the existing `verification/v020/README.md` intake workflow; do not fabricate reviewers, labels or adjudication. ScopeGuard remains gated. No push or deployment.

## v0.22 — Structured admission experiment (not promoted)

The existing frontend design and default extraction behavior remain unchanged. Enable the experimental structured adapter explicitly with PowerShell `$env:UNFOG_EXPERIMENTAL_STRUCTURED='1'; node server.js` (unset the variable to restore the previous path). It reviews obligation, actor, commitment, relevance and field separately, validates a fixed schema, requires coherent classifications, and admits only exact source spans. Unrepresented whole-parent statements and generic uncertainties may be offered for recovery, but every recovered statement must pass the identical gate and final conflict reconciliation. Specific conflicting or revoked decisions are not reopened. Failure returns review-only through the existing API error path. This is a bounded experimental recovery mechanism, not arbitrary atomic semantic decomposition or a proof of injection immunity.

The frozen PURE test pilot (20 requirements, 20 non-requirements, two source documents, no normalized overlap with the recorded previous pilots) used the actual local Qwen 3.5 0.8B and Qwen 2.5 3B models. On those same 40 cases the baseline yielded 17 TP, 14 FP, 6 TN, 3 FN; the original 3B admission yielded 11 TP, 3 FP, 17 TN, 9 FN; structured admission yielded 0 TP, 0 FP, 20 TN, 20 FN. Precision is undefined for an all-negative classifier. All calls completed without reported inference errors, but the structured model's semantic classification collapsed toward unclear/None. Do not promote it. The original admission path remains available unchanged. The prior RFI and PURE/FNFC labels are not full-brief commitment labels, and no independent full-brief reviewer submissions have been obtained. ScopeGuard remains gated.

Tests: `node --test tests/*.test.js` (106/106), `python tests/browser_test.py` (mocked API/clipboard regression passed). The new full-brief runner is in `verification/v022/run-full-briefs.cjs`; it accepts a frozen human-adjudicated gold file and requires at least 100 unique briefs before any inference. See `verification/v020/README.md` for blinded intake and `verification/v019/full-brief-adjudication.md` for the annotation protocol. The structural scorer cannot itself verify human independence. No native Windows browser recheck, GitHub push or deployment was performed for v0.22. Raw public-corpus sample and live benchmark logs remain in the laptop's `Downloads/Unfog-live-validation/v022` folder; they are not redistributed in this archive.

## v0.23 experimental staged admission

Five separate, flat JSON classifications for obligation, commitment, relevance, actor, and field replace the nested response in the opt-in staged adapter (`UNFOG_EXPERIMENTAL_STAGED=1 node server.js`). Exact source/parent spans and the existing deterministic admission policy remain mandatory. Each stage has a deadline; a malformed or failed stage cannot admit a confirmation. The default and previous experimental paths remain unchanged.

Live diagnostic (Qwen 2.5 3B, 12 self-authored development examples, identical candidate inputs): nested 14/60 axis matches, staged 36/60. Commitment matched only 4/12; field None decreased from 12/12 to 6/12. Neither result is independent full-brief accuracy. The combined live benchmark submission remained pending at checkpoint; successful live recovery is not established. The local test suite passed 118/118 and the main mocked browser regression passed. Native Windows full-application testing was not rerun.

Independent full-brief labels obtained: 0/100. Review intake instructions in `verification/v020/README.md`; run the v023 full-brief runner with an independently adjudicated, frozen gold corpus. ScopeGuard remains locked. No push/deployment or cosmetic edits.

## v0.24 experimental binary-first admission
The commitment classifier now answers a binary question (definite requirement vs not established); only affirmative candidates advance. Conditional commitment is checked separately, and actor/category use letter-coded choices. The prior deterministic gate and default adapter remain unchanged. Run with `UNFOG_EXPERIMENTAL_BINARY=1 node server.js` (PowerShell: `$env:UNFOG_EXPERIMENTAL_BINARY='1'; node server.js`). This is not a validated release. Use `verification/v024/run-full-briefs.cjs` only with independently adjudicated, frozen gold. See the validation report for the observed test boundary.

### v0.25 focused experimental candidate (not promoted)

The v0.24 diagnostic checkpoint was recovered (12 statements). This release adds an opt-in, one-candidate-per-stage, direct semantic-label classifier. It is a failed live experiment, not an accuracy upgrade. The focused actor stage scored 9/12 versus 6/12 for v0.24, but commitment dropped from 11/12 to 6/12 and category from 8/12 to 6/12. On the frozen sample, the focused adapter confirmed none of the 11 known FNFC misses and none of the 20 balanced external PURE statements. The older v0.24 binary adapter confirmed one previously missed FNFC positive statement through the existing structured gate, and one of ten positive PURE statements, with no binary false positives. These are statement-level proxy results, not independent atomic or approval-status accuracy.

The default pipeline and prior flags remain unchanged. To reproduce the focused experiment, explicitly set `UNFOG_EXPERIMENTAL_FOCUSED=1`. Full-brief runner: `node verification/v025/run-full-briefs.cjs gold.json EXPECTED_SHA256 new-output-directory`. Do not fabricate human gold. No independently adjudicated full briefs were received. ScopeGuard remains gated. Main browser regression passed with mocked API and clipboard; native full-app testing was not repeated.

## v0.26 — supervised detector research checkpoint

See `verification/v026/README.md` for reproducibility instructions and measured limitations. No model is integrated into the application. The v0.25 runtime and UI remain unchanged.

## v0.27 — compact pretrained detector research

See `verification/v027/README.md`. Actual full BERT Tiny CPU fine-tuning completed. Document-separated test performance failed the gate (36.77% precision, 66.58% recall). New approval-status data intake checks require independent human evidence and isolated acceptance briefs. No model is promoted; ScopeGuard remains locked and the application is unchanged.

### v0.28 research checkpoint
Controlled comparison of frozen MiniLM embeddings, standard and hard-negative heads, and a same-split lexical baseline: 1,198 training, 291 validation, 254 new held-out statements. Standard MiniLM was selected on validation but reached only 70.37% precision and 77.55% recall on held-out documents. The hard-negative variant did not improve the holdout. See `verification/v028/README.md` and `validation.json`. Existing runtime remains unchanged and ScopeGuard stays gated on genuine independent full-brief labels.

## v0.29 research checkpoint
See `verification/v029/` for a controlled frozen versus last-layer MiniLM experiment, five new tests, source screening, and measured-status report. The runtime and frontend are unchanged. Independent approval-status training and full-brief acceptance require genuine reviewed labels; ScopeGuard stays locked.

## v0.30 — independent annotation collection checkpoint
Separate offline review tool, original-source collection form and blank manifest in `verification/v030/`. No human data obtained or generated; existing models, frontend and runtime unchanged. Tests cover source-span integrity and compatibility with the previous three-reviewer adjudication pipeline. See `verification/v030/README.md` for exact collection, review and validation steps. Approval-status training and ScopeGuard remain gated.

## Verified MVP submission candidate (2026-12-05)
See [MVP setup and deployment preparation](verification/mvp/README.md) and [release validation](verification/mvp/release-validation.json). This supersedes historical no-push notes for the authorized MVP consolidation. 158 automated tests, nine static browser checks and five repeated authored live Qwen workflows passed. The static public preview is explicitly rules-only; the local edition performs actual Qwen inference. No independent approval-status acceptance or public deployment. ScopeGuard remains gated.
