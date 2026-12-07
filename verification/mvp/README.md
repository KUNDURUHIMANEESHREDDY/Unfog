# Submission MVP verification

## Scope
The local AI edition uses Qwen 3.5 0.8B through loopback Ollama. The separate public static edition is explicitly rule-based and needs human review; it is not an AI service. No independent full-brief semantic accuracy claim is made. ScopeGuard and other proposed engines remain gated.

## Local AI edition
Requirements: Node.js 22 (tested 22.23.5), Ollama running locally, model `qwen3.5:0.8b`. From a fresh checkout run `ollama pull qwen3.5:0.8b` if the model is absent, then `node server.js` and open http://127.0.0.1:8000. Select Qwen in the workspace. Avoid experimental flags. The server is intentionally bound to loopback with strict host and origin checks; do not expose or proxy it publicly as-is.

## Public static preview
Run `node verification/mvp/build-static-demo.cjs NEW_OUTPUT_DIRECTORY` with a non-existing destination outside the repository. Only index.html, app.js, engine.js and modules/briefcompiler.js are emitted. Upload only this output directory to an HTTPS static host (no login, build command or server dependency). Do not upload the repository, archive, raw research material or Ollama. The generated app removes the Qwen fetch branch, selects rules even if the mode is manipulated, and forbids network connections with CSP. The notice distinguishes rule-based results from AI results. Imported saved projects may contain historical analysis; any new analysis is rule-based.

## Verification
Run `node --test tests/*.test.js verification/mvp/static-demo.test.cjs`. Run `python verification/mvp/test-static-demo.py NEW_OUTPUT_DIRECTORY` on Windows with Python Playwright and Edge. The latter tests a genuine loopback HTTP origin, actual clipboard/download, exact source, questions, checklist, draft editing, clarification, source markup safety, viewport overflow, zero external requests and blocked fetch. A loopback origin is not a deployed HTTPS site. Verify the public URL from a separate device/network, including clipboard, before submission.

## Submission disclosure
Demonstrate real AI inference with the local edition and label the hosted static preview as rule-based. A public rule-based preview alone does not demonstrate publicly hosted AI inference. The current work was tested in a fresh clone on the same Windows laptop, not a pristine OS or second physical machine. The public rule-based preview is deployed and verified; repository visibility remains private. Independent adjudication and acceptance remain outstanding.

## Latest MVP consolidation
The local edition includes the bounded semantic fixes and standalone heading filter. The static build includes the same shared heading filter and preserves the visual design. Use a new output directory for each build and test. release-validation.json records the fresh 158-test run, nine static checks and exact five-case live regression (16 initial, 21 after clarification, zero extra or forbidden confirmations). The fixture is authored and repeated, not independent gold. The ZIP contains exactly four allowlisted files; extract them at the static host document root. HTTPS and public access must be tested after deployment; never publish the entire repository as a static directory. Render hosts the public preview; no credentials are required by the static bundle. Roll back by redeploying the previously verified bundle if public verification fails.

See [public deployment verification](../../docs/deployment/README.md) for current HTTPS evidence and release information.

## Guided submission interface
The full local application opens the guided five-step journey by default. Use Advanced view to access the previous workspace, project tabs and editor tools. The static rules-only preview remains the legacy limited edition; do not advertise that build as the full five-module workflow. Run the real Edge/Ollama tests in test-guided-journey.py and test-guided-recovery.py. Measured reports are tied to the base plus exact modified runtime hashes.

### Submission consolidation
The widened reference-derived frontend is verified locally with all five modules. See wide-submission-20261207-measured.json for live browser, recovery, layout and legacy static-preview results. The server remains loopback-only; publishing to GitHub does not deploy a hosted full-stack app.

### Full guided hosted edition
Build with UNFOG_PUBLIC_GUIDED=1 node verification/mvp/build-static-demo.cjs NEW_OUTPUT_DIR (set the environment variable using your shell). The generated 10-file allowlist includes release.json, with nine asset hashes. This is rule-based, all five modules execute in the browser, no hosted AI. Keep the CSP and the advisory lock. Verify using python verification/mvp/test-hosted-guided.py NEW_REPORT_DIR SITE_DIRECTORY_OR_HTTPS_URL. No customer brief leaves the browser during this tested journey. Browser storage remains opt-in; reviews are self-declared, not authenticated.
