# Request for independently authored project briefs

We are collecting original project briefs to evaluate whether a requirements assistant correctly distinguishes confirmed scope, unresolved decisions and commitments it must not claim. Participation is voluntary. Do not include confidential documents, names, contact details, account details, credentials or other personal information. Share only material you have permission to provide for this use. A coordinator must verify permission before inclusion; do not send sensitive documents to public repositories or AI providers. You may decline to provide any brief.

For each permission-cleared brief, supply:

| Field | What to supply |
|---|---|
| `id` | Coordinator-assigned opaque unique identifier |
| `source` | Complete, de-identified original brief, including relevant decision changes, at most 12,000 UTF-16 code units |
| `provenance` | Non-identifying source reference and basis of permission; private permission evidence kept separately |
| `family` | Coordinator-assigned project/source group; revisions stay together |
| `split` | Coordinator assigns `train`, `validation` or `acceptance` before training |
| `permissionCleared` | `true` only after the coordinator verifies authorization |
| `independentlyAuthored` | `true` only for verified original human-authored material independent of model output |

Do not invent a client brief, permission or a reviewer. Do not fill in missing decisions. Submit the original text with ambiguous wording and exclusions intact. A brief's author should not serve as its independent reviewer. Reviewers should not see model output or each other's work. The third adjudicator records the final annotation and decision rationale.

**Collection target:** at least 100 separate acceptance briefs plus training and validation briefs from disjoint families. Obtain adequate confirmed, unclear and forbidden examples in every partition before training or evaluation. No data is included with this blank form.
