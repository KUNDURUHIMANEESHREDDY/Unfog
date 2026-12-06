# Current default-runtime independent acceptance

Status: **0/100 verified independent briefs available**. This tooling does not certify human provenance, grant approval, deploy software, or unlock ScopeGuard.

Use the offline reviewer from verification/v030 (including Operational constraint). Follow the existing permission-cleared source collection and blinded two-reviewer plus third-adjudicator workflow. The coordinator must verify consent, authorship, reviewer independence, completeness and family isolation from all development data outside software. Use at least 100 acceptance cases, with confirmed, unclear and forbidden examples. Do not treat synthetic test data as independently authored material.

Prepare a PRIVATE JSON bundle with keys manifest (acceptance-only source manifest), reviewA, reviewB, adjudicated (the actual three exported submissions). Freeze its exact bytes and record SHA-256 before inference. Keep the bundle and output outside source control. No automatic inference is performed on an incomplete bundle.

    node verification/v031/run-default-acceptance.cjs PRIVATE_BUNDLE.json EXPECTED_SHA256 NEW_PRIVATE_OUTPUT_DIRECTORY

The runner uses qwen3.5:0.8b through the current default clause adapter and final engine aggregation, not previous experimental adapters. It validates the source manifest and submissions, adjudication comparisons, class coverage and immutable bundle hash; records runtime and observed model hashes; writes private predictions and structural metrics. Exit 0 means structural thresholds only, not human acceptance. No output is accepted as an approval certificate. Never publish private source material.

Reproduce development tests (not acceptance):

    node --test tests/*.test.js
    python verification/v031/test-reviewer-native.py

The latter uses Microsoft Edge, Playwright and local Ollama with explicitly synthetic automation fixtures. It tests all three offline review roles, exact CRLF source spans, blocked undersized and wrong-hash bundles, and actual default runtime scoring. No human reviews are fabricated or obtained. Main UI textarea normalization of CRLF to LF was detected separately; the direct runner preserves original source. Do not silently normalize a frozen corpus.
