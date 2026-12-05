# ClientTwin advisory candidate

## Contract
ClientTwin compares decision-level hypothetical alternatives for unresolved BriefCompiler records. It does not simulate a real person's beliefs or predict their preferences. This initial module is deterministic, not a generative model. It uses fixed decision-category alternatives and questions, not a probability score. The original compiler result, confirmed scope, checklist and draft remain unchanged.

Public API: simulate(brief, {limit: 12}). Input is a current BriefCompiler analysis result; output is immutable and separate, with exact source, advisory status, source record IDs, evidence offsets (null for missing decisions), two hypothetical alternatives per supported decision, questions, omitted count and manual-review count. It validates record IDs, status and offsets, supports a limit of 1 to 24, omits recognizable excluded/injected text, and returns unavailable on review-only results. Unknown or contradictory open records require manual review. No payment-provider alternatives unless there is an explicit confirmed payment feature candidate. These heuristics are not a comprehensive semantic exclusion detector; an upstream misclassification can hide open decisions. Always review the original source.

## Try locally (Node.js 22+)

    node -e "const {analyze}=require('./engine');const {simulate}=require('./modules/clienttwin.cjs');console.log(JSON.stringify(simulate(analyze('Build a modern website. Need it ASAP.')),null,2))"

    node --test tests/clienttwin.test.js
    node --test tests/*.test.js verification/mvp/static-demo.test.cjs
    node verification/clienttwin/live-pilot.cjs local-data/verification/clienttwin-new-run

The last command requires local Ollama and qwen3.5:0.8b. Choose a new output directory. It evaluates five newly authored briefs, including a second inference for an explicit budget clarification. Real model inference is upstream only; ClientTwin itself has no network or storage. Raw results are local and excluded from Git.

## Results
12/12 module tests and 170/170 combined automated tests passed. Two observed edge failures (neighboring excluded clause and missing provider for excluded payments) were reproduced and fixed. Initial test-first run failed because the new module did not yet exist; the subsequent two behavioral failures were observed before their fixes.

Live pilot: 4/5 passed, 6/6 upstream analysis calls completed. CT05 failed expected performance advisory because the upstream adapter classified "Make it scalable." as a confirmed Deliverable. Reproduced by a separate live diagnostic. No change to the compiler, frontend, server or deployed site. This is a development benchmark, not independent validation. See validation.json. Integration gate: resolve upstream vague quality misclassification with tests and repeat live pilot before exposing ClientTwin through the MVP. ScopeGuard remains locked.

## Quality classification follow-up
The original validation.json is preserved. The bounded adjective-only quality guard in the default Qwen adapter resolved CT05. See quality-fix-validation.json: 5/5 repeated ClientTwin cases, six real upstream calls, 174/174 automated tests. This passes the specified local pilot gate, not independent acceptance. The frontend and deployed release are unchanged. Next: opt-in advisory interface integration and browser tests. No push or deployment authorized.

## Local browser integration
ClientTwin uses the same deterministic module in Node and the local browser. Dedicated tab shows read-only hypothetical alternatives, source evidence and clarification questions. Existing source jump, clipboard and actual-answer workflow are reused. Recomputes from the current result; no new model call for advisory generation. The browser test initially failed because the tab was missing; final run passed all five frozen cases and six actual upstream model analyses, 36 initial advisory decisions, one actual budget clarification, zero browser errors. Tests: 174/174 automated, 9/9 static preview browser checks. Fixture JSON is committed-candidate authored development material, not human gold. Run python verification/clienttwin/test-browser.py local-data/verification/clienttwin-new-browser-run from the repo with local Ollama, the pinned Qwen model and Windows Edge installed. See browser-validation.json. Existing static build excludes the local advisory script; standalone HTML remains unchanged. No push or redeployment. Broader semantic and cross-device testing remain outstanding.

## Lifecycle verification
Run python verification/clienttwin/test-lifecycle.py local-data/verification/clienttwin-lifecycle-new with Windows Edge, Playwright and local Ollama. Eight checks passed: session-only reload, project isolation, opt-in restore, cross-tab write protection, opt-out erasure, real unavailable-model fallback, restored-model recovery and zero JS errors. No new inference on project restore or switching. The initial harness used an invalid model name; corrected to a valid but uninstalled Qwen tag. See lifecycle-validation.json. Frozen fixtures retain LF line endings for reproducible checksums. Earlier results and public deployment remain unchanged.
