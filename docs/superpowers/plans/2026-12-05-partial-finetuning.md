# Partial MiniLM fine-tuning implementation plan

Research only. Keep the runtime and frontend unchanged. Compare a frozen MiniLM encoder with a last-layer trainable encoder using the same initialization, split, optimization schedule, pooling and classifier head. Expand the v0.28 training set with mashboot.pdf; retain the validation families and reserve previously unused WARC and fishing document families for a binary-detection holdout. Old holdouts remain excluded. No claims of full-brief approval from these labels.

- [ ] RED/GREEN: test split reservation and parameter-freezing contract, including invalid layer counts and unknown model layout.
- [ ] Verify corpus and pinned MiniLM checksums, freeze row manifest, fit both variants on training only, select thresholds/checkpoints on validation only, evaluate both once on held-out documents.
- [ ] Inspect public full-brief sources and require independent human provenance before approval training. No generated gold.
- [ ] Run complete Node and targeted Python tests; preserve artifacts and limitations. No deployment, GitHub push, or ScopeGuard integration.
