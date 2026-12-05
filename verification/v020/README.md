# Independent full-brief review handoff (uncompleted)

No independently adjudicated client briefs have been received. The RFI sample is a binary statement-level benchmark, not full-brief approval-state ground truth. This workflow generates blank human-review packets, not labels. Use de-identified, independently authored sources with permission. Never share private client data without permission.

1. Create `sources.json` with `cases` containing at least 100 unique objects: `id`, `source`, `provenance`, `permissionCleared: true`, `independentlyAuthored: true`. Record real provenance and consent; the declarations are not verified by software.
2. Run `node verification/v020/review-intake.cjs prepare sources.json > review-blank.json`. Give separate copies to two consenting independent reviewers; no model output. Each assigns an opaque ID and completes the annotations following the v019 protocol.
3. Run `node verification/v020/review-intake.cjs adjudicate sources.json reviewA.json reviewB.json > adjudication-blank.json`. A third independent reviewer completes every case, records the reason, and selects final labels.
4. Run `node verification/v020/review-intake.cjs assemble sources.json reviewA.json reviewB.json adjudicated.json > gold.json`. Freeze the gold and source hashes before running the model. Never hand-edit predicted rows or alter the gold to improve scores.
5. Run the existing `verification/v019/score-full-briefs.cjs` against predictions. Only promote after verified reviewer independence, semantic review, >=95% confirmed precision and recall, zero forbidden confirmations and zero inference errors. Distinct IDs and exact offsets alone do not establish human independence.

The fixture in the unit tests is synthetic and deliberately excluded from acceptance evidence.
