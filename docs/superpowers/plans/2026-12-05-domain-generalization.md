# Domain generalization implementation plan

Goal: compare frozen pretrained MiniLM embeddings with standard and training-only hard-negative-weighted supervised heads on a new document-separated binary detection benchmark. Preserve v0.27 and the runtime; no release or deployment.

1. Inspect v0.27 report, prior document families and dataset provenance. Reserve libra.doc and ctc-network.pdf before training; keep v0.27 validation and test families out of the new training set. Expand training with beyond.pdf and philips.doc.
2. RED: tests for split leakage, duplicate removal, contradictory labels and hard-negative weights. GREEN: implement data freeze, per-training-family cross-fitting and deterministic weighting. No label/threshold selection from holdout predictions.
3. Pin MiniLM revision and checkpoint hashes; run CPU embedding extraction and both heads. Choose threshold on validation only, freeze artifacts, evaluate once on new held-out documents and report per-document results. Binary labels are not approval-state labels.
4. Check human-label intake, keep independent 100-brief acceptance gate closed if no genuine gold exists. Run existing regression suites. Archive code, manifest and measured report; keep raw data and model weights on Windows. No GitHub push.
