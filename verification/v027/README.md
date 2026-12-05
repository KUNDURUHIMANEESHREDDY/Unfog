# v0.27 pretrained transformer research

The CPU experiment fully fine-tuned Google BERT Tiny (4,386,178 trainable parameters), loading only the pinned safetensors checkpoint. It selected epoch 3 and threshold 0.3 on two training-independent validation documents, then evaluated two reserved document families from the published ReqExp/PURE labels. The model failed the acceptance target. The measured Windows checkpoint is retained for research, never loaded by the Unfog server.

## Reproduce

Acquire the checksummed CSVs described in `../v026/README.md`. Use a dedicated Python 3.11 environment. Install `../v026/requirements.txt`, CPU PyTorch 2.7.1 from its official CPU wheel index, and `transformers==4.57.1 safetensors==0.6.2`. Obtain `config.json`, `vocab.txt` and `model.safetensors` from the pinned Google checkpoint `google/bert_uncased_L-2_H-128_A-2` revision `12e6feda7b005864b03bd5f7f5b6a7d00f24c82e`. The trainer checks all input hashes; it requires local checkpoint files, does not execute remote model code and does not load pickle weights.

Run from this directory:

```
python -m unittest -v test_training.py
python train_transformer.py DATA_DIR CHECKPOINT_DIR NEW_OUTPUT_DIR
```

Use a new output directory. Do not select a production model or tune the threshold against the reserved test families. The prior v0.26 result is on different test documents, so no controlled improvement claim is supported. Training, validation and test groups are disjoint; normalized duplicates and char-TF-IDF similarity >=0.95 are excluded across splits. This heuristic cannot prove semantic independence. The report is a summary of the measured run; raw model artifacts and raw report remain in `Downloads/Unfog-live-validation/v027/neural-run-1`. Source bundle excludes model weights and external corpus files. No runtime wiring or frontend changes.

## Approval-status data

No genuine independently adjudicated full briefs have been supplied. The three-class approval preparation tool consumes human gold produced through the blinded review workflow (`../v020/README.md`) plus a separate manifest. The manifest must have `cases` with `id`, `sourceHash` (SHA-256 of UTF-8 source), `family`, `split` (`train`, `validation`, `acceptance`), and explicit true attestations `permissionCleared`, `independentlyAuthored`, `humanReviewed`. Use group assignments that keep related briefs, client revisions and document families together. Human reviewers must independently verify source provenance and labels; software cannot establish authenticity from IDs or boolean flags.

```
python prepare_approval_data.py GOLD_JSON GOLD_SHA256 MANIFEST_JSON MANIFEST_SHA256 NEW_PRIVATE_OUTPUT_JSON
```

Requires separate training and validation briefs plus at least 100 acceptance briefs, with confirmed, unclear and forbidden labels represented in each split. It checks exact UTF-16 evidence spans, disallows conflicting confirmation of forbidden spans, and preserves full source context. It does not generate labels, train a classifier, or certify independent review. Keep the private output local. Train a separate approval classifier only after obtaining enough authentic training and validation data; acceptance briefs must remain frozen and excluded from fitting. The existing atomic full-brief scoring and human verification gates remain required. The synthetic unit fixtures are not gold or acceptance evidence.
