# Independent human approval-data collection — v0.30

**Status:** collection tooling only. No independently adjudicated briefs obtained (0/100 acceptance briefs); no new training, no acceptance benchmark, no ScopeGuard integration. Do not treat the test fixtures, public binary-requirement labels, or model predictions as human gold.

## Domain language
- **Confirmed:** explicit, current, source-backed commitment; keep actor, conditions, quantities, restrictions and negation attached.
- **Unclear:** a proposal, unresolved question, ambiguity, or insufficiently specified requirement that still needs a client decision.
- **Forbidden confirmation:** explicitly excluded, revoked, contradicted, or otherwise unsupported commitment that must not be presented as confirmed. Mark the exact evidence and reason. Unclear material may also be marked forbidden to confirm; it cannot overlap a confirmed record.
- **Brief family:** related documents, revisions or client/project sources; all must belong to the same split. Assign families before review and model fitting.
- **Independent adjudication:** two people review separately without AI predictions or each other's answers; a third reconciles disagreements and records reasoning. Different IDs and attestations are necessary metadata, not proof of real independence.

## 1. Obtain source material (human action required)
Ask consenting project owners, clients or project mentors for de-identified, authentic, complete original briefs that may be used for this purpose. Do not use confidential materials, personal information, AI-generated briefs, fabricated provenance or scraped copyrighted text without appropriate permission. Preserve context: initial requests and explicit scope decisions/revisions belong together. Use `source-collection-form.md` and `sources-template.json`. The latter is intentionally empty. The required corpus contains at least 100 acceptance briefs, plus distinct train and validation families; actual training size depends on class balance and coverage. Do not use acceptance text to tune prompts or fit a model. Keep a separate private permission log.

Use the following command from the project root to validate a filled source manifest before creating review packets:

```sh
node -e "const f=require('node:fs');const c=require('./verification/v030/reviewer-core.cjs');const m=c.validateSourceBatch(JSON.parse(f.readFileSync(process.argv[1],'utf8')));console.log('Validated '+m.cases.length+' source declarations; human verification still required')" sources.json
```

This checks declarations, duplicate IDs and normalized source text, family separation, and a 12,000 UTF-16 code-unit limit. It does not establish consent, authorship or near-duplicate independence. Inspect these manually. The JSON schema fields are described in the collection form.

## 2. Independent review and adjudication
Follow the full annotation policy in `../v019/full-brief-adjudication.md`. Use the existing packet creation, reconciliation and assembly commands from the project root:

```sh
node verification/v020/review-intake.cjs prepare sources.json > review-blank.json
node verification/v020/review-intake.cjs adjudicate sources.json reviewA.json reviewB.json > adjudication-blank.json
node verification/v020/review-intake.cjs assemble sources.json reviewA.json reviewB.json adjudicated.json > gold.json
```

Run each command only after the preceding inputs exist; stop on an error. The coordinator verifies permissions, allocates distinct opaque reviewer IDs and distributes two copies of the blank review packet independently. Reviewers open `reviewer.html` in a local browser, load their packet, enter their assigned ID, select exact source evidence, choose the status and field or forbidden reason, and mark each brief complete only after reading all of it. Save progress JSON manually; reload it to continue. Export the completed submission and return it privately. Once both submissions arrive, the coordinator creates the adjudication packet; the third reviewer loads it, sees both independent reviews, records their own final labels and reason for each case, and exports. Never provide model output to annotators. Keep all packets out of public source control and external services. The UI has no backend, model calls, network requests or automatic persistence. The coordinator's existing intake checks immutable source and SHA-256; UI labels are not independently certified.

## 3. Freeze the corpus and train only when ready
Use `../v027/prepare_approval_data.py` and its README. Create a separate manifest with the source hashes, family/split, and verified `humanReviewed`/permission/authorship declarations. Freeze both input files and record SHA-256 hashes. Require nonempty train and validation splits with class coverage, and >=100 acceptance cases with all three statuses. Keep acceptance labels private and isolated from training; use only train/validation for model development. Train a context-aware three-class approval classifier only after data quality checks. Retain a simple baseline, report per-class and family-level metrics, and use train-only preprocessing. No model training was performed here.

## 4. Release gate
The previous target remains >=95% confirmed precision AND recall, zero forbidden confirmations, zero inference errors and independently verified full-brief semantic correctness. Run the existing full-brief scoring workflow on frozen acceptance cases after the eventual model is integrated into an experimental candidate. Do not unlock ScopeGuard on unit tests or sentence-classification scores.

## Verification and limits
`node --test tests/*.test.js` passed 148/148 (eight new tests); `python verification/v030/test_reviewer_browser.py` passed in system Chromium by loading the real reviewer page into an in-memory document and verifying file upload, Unicode/CRLF source offsets, completion/export and no observed HTTP requests. Playwright bundled Chromium was missing; direct file navigation in system Chromium was blocked by the environment. Direct file launch on Windows, full-app native inference, real human collection, approval training and the acceptance benchmark remain unverified. The browser test packet is synthetic test data, not independent evidence. No frontend, runtime or previous model changes, push or deployment.
