# v0.26: trained requirement-detector investigation

The [ReqExp labeled corpus](https://zenodo.org/records/4630687) supplies binary statement labels, not commitment/approval status, atomic evidence or forbidden confirmations. The reference research is [Extracting Software Requirements from Unstructured Documents](https://arxiv.org/abs/2202.02135). The experiment is a filtered software-document subset, not a replication of the paper's entire benchmark.

## Reproduce locally

On Windows, the verified source CSVs, isolated Python environment, training script, fitted artifacts, pretest manifest and measured report are in `Downloads\Unfog-live-validation\v026`. `trained-run-1` is immutable evidence. Use a new output directory for each reproduction. Acquire the three published CSVs from the ReqExp record, then run:

```powershell
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
.\.venv\Scripts\python.exe -m unittest -v test_detector.py
.\.venv\Scripts\python.exe train_detector.py DATA_DIR NEW_OUTPUT_DIR
```

Train on ten allowlisted software documents, grouped into seven document families, and perform four-fold group CV. Select a threshold and model using training CV only. The original single-document validation CSV is checksum-verified but unused. Freeze trained models and configuration before opening held-out text. Filter the test subset to two ordinary software documents; remove normalized train/test duplicate strings and audit near duplicates by training-vocabulary character TF-IDF cosine similarity at 0.95. This is a heuristic, not proof of no semantic overlap. The text filters and length limits make the results conditional on the selected subset. The test document sources appeared in earlier project experiments, so the holdout is separated from training, not wholly unseen across the project's history. The final test must not be reused for tuning. The report records every candidate and selection. Do not load untrusted Joblib files: the fitted artifacts are local research outputs only. The download bundle intentionally excludes raw corpus and serialized models.

Three classifiers: word/character TF-IDF plus logistic regression; 48-dimensional latent semantic analysis (truncated SVD) plus logistic regression; combined features plus logistic regression. These are lightweight supervised models, not pretrained neural encoders. Model selection by grouped CV F1 chose the hybrid. Lexical TF-IDF was strongest on held-out F1, but no model passes 95% precision and recall. No model is promoted. Prediction times are mean per statement measured within warm batch prediction, excluding model loading, segmentation and application overhead.

## Human adjudication

Use the existing `verification/v020` blinded intake and `verification/v019` scoring workflow. Obtain 100 permission-cleared independently authored client briefs and annotations from independent reviewers, with a separate adjudicator. No genuine gold has been supplied. Do not equate binary dataset labels with human-approved scope. Do not integrate ScopeGuard before full independent gates pass. The next evaluation must use new document families, preferably multiple domains, and approval-state-specific labels.
