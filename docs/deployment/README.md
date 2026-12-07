# Deployment

- Public URL: https://unfog-briefready.onrender.com
- Render static site; deployed commit e44d9ba6d1c4f03ecf96631c60362acc36e94fcb, 5 December 2026.
- Build command: node verification/mvp/build-static-demo.cjs public-demo
- Publish directory: public-demo
- Automatic deployment: off.
- Public edition: rule-based only. Local Qwen inference is not publicly hosted.

[Public verification](public-verification.json) records nine successful checks in a fresh Edge context, four matching assets after newline normalization, five internal paths returning 404, no page errors and a successful CSP blocking probe. This is not a comprehensive security audit or a second-machine test. [Screenshot](public-demo-screenshot.png) captures the synthetic example.

Use the [MVP instructions](../../verification/mvp/README.md). Publish only the four-file build, never the repository root, local server or private research material. Keep the known-good release until a new candidate is verified.

## Guided hosted candidate
Set the existing Render static site's UNFOG_PUBLIC_GUIDED=1 environment variable, then deploy the verified revision. This enables the full five-module browser edition, not live AI. Keep automatic deployment off. The default build remains the legacy fallback. Run verification/mvp/test-hosted-guided.py against the HTTPS URL, including asset digest checks, real module interaction and export. Record actual deployed revision and evidence after verification; the earlier public verification is historical.

## Live guided submission deployment
- Public URL: https://unfog-briefready.onrender.com
- Render deploy dep-dcbdtnu8bjmc73d2mn10, commit 1186f001d589e01402b9cc60867319b86f444d15, status live. UNFOG_PUBLIC_GUIDED=1, auto-deploy remains off.
- Actual HTTPS native Edge journey 5/5 across all modules, 11 advisory findings, Markdown and advisory JSON exports, mobile checked, no browser errors or POSTs. All nine deployed asset hashes verified and match the tested local candidate after newline normalization. Five internal paths returned 404. ScopeGuard automated approval locked. This is a browser-only deterministic MVP, not cloud Qwen inference, authenticated review or a comprehensive security audit.
- Evidence: ../../verification/mvp/hosted-guided-public-20261207-measured.json. Local Ollama edition remains available separately.
