# Independent dependency review: coordinator handoff

Status: collection not started or independently verified by this run. No participant submissions are supplied here. The full-brief acceptance gate in verification/v031 remains 0/100 verified cases.

## Invitation for a faculty or project coordinator to distribute

We are evaluating whether a requirements assistant correctly identifies prerequisites, alternative conditions, and contradictory client statements. Would you help coordinate a voluntary collection of original, permission-cleared project conversations and independent reviewers? Please use de-identified material only, remove credentials and personal details, and do not share confidential records. We need independently authored conversations rather than AI-generated examples. Participation can be declined. Keep original permission records and reviewer identities private, outside the repository.

## Collection and blind review

Use the existing source collection form in verification/v030. Start with a permission-cleared pilot of 5-10 unrelated source families; the pilot is for testing the review process, not for claiming the required 100 acceptance cases. Preserve nested conditions, negative statements, changes, unresolved references and speaker context. Assign opaque source IDs. A coordinator checks permission, authorship, family isolation and reviewer independence. Each source has two reviewers working separately; a third adjudicates disagreements without seeing system predictions. Keep the source text and actual reviewer submissions in private storage. Do not commit them or submit them to a third-party model. Freeze the adjudicated packet before executing any candidate.

## Blank annotation worksheet (one copy per reviewer)

Source ID: ____
Reviewer opaque ID: ____
Annotation version: ____

For every governing relationship or unresolved reference, record:
- Dependent requirement identity, exact source span and verb/action.
- Full prerequisite expression: AND/OR groupings with parentheses; each named leaf and its required, included or approved condition; exact source spans.
- Positive assertion, negative relationship claim, or ambiguous/nonassertion. Do not interpret a denial of necessity as an unmet prerequisite.
- For opposing claims, cite both spans and distinguish a denial entailed by positive assertions from partial overlap, different qualifiers or unresolved meaning. Use a review label if uncertain.
- For indirect references, cite the antecedent and the referring statement; abstain if the identity cannot be established.
- Separate hypothetical condition satisfaction from actual approval. Source speaker claims never establish authenticated authority.
- Record no-relationship examples and ambiguous groupings rather than inventing dependencies.

Adjudicator: record disagreements, final expression/polarity/condition, source spans, and rationale. The coordinator freezes the complete private packet and its SHA-256. This worksheet is a blank human process aid, not an implemented independent scorer or a certification of provenance. Do not use the development fixtures as acceptance sources. Report the actual independently labelled dependency metrics and full-brief metrics separately. Do not activate runtime integration on synthetic results.

## Offline dependency pilot commands

Copy pilot-manifest-template.json into a restricted private folder outside every Git worktree. Do not edit the repository template with real data. Add 5-10 permission-cleared conversations from distinct source families, each with id, family, author (opaque ID), source (original de-identified text, at most 12000 UTF-16 units), provenance (non-identifying permission reference), permissionCleared and independentlyAuthored. Only the coordinator may set the latter two true after actual verification. The coordinator and all three reviewers must use distinct opaque IDs that are not any source author. Mode human-pilot is a declaration, not proof of human authorship. Mode synthetic-development requires both flags false. Known versioned synthetic sources are rejected in human-pilot mode by normalized-text matching, which cannot detect all paraphrased or otherwise leaked sources.

All paths below must be outside the repository and Git worktrees; create the parent private directory first. Use restricted access permissions and avoid shared/synced storage. Windows ACLs are the coordinator's responsibility. Do not send private files to model providers, commit them, or use the repository as an exchange directory. Generated review packets omit the manifest's provenance and author identity. The coordinator distributes A and B separately; the tool cannot enforce human blinding after distribution.

From repository root (replace placeholders with actual private paths, opaque IDs and hashes):

node verification/model-dependencies/pilot-cli.cjs prepare MANIFEST MANIFEST_SHA256 REVIEWER_A_ID REVIEWER_B_ID NEW_PACKET_DIR
node verification/model-dependencies/pilot-cli.cjs adjudicate MANIFEST MANIFEST_SHA256 COMPLETED_A COMPLETED_B ADJUDICATOR_ID NEW_ADJUDICATION_DIR
node verification/model-dependencies/pilot-cli.cjs freeze MANIFEST MANIFEST_SHA256 COMPLETED_A COMPLETED_B COMPLETED_FINAL NEW_BUNDLE_DIR
node verification/model-dependencies/pilot-cli.cjs score BUNDLE_JSON BUNDLE_SHA256 NEW_REPORT_DIR

Use PowerShell Get-FileHash -Algorithm SHA256 on the exact manifest bytes; supply lowercase hex. After prepare, each reviewer edits only the labels and completed fields in their own JSON packet. Do not alter source, ID, sourceHash, mode or role. Complete every case, including explicitly reviewed cases with empty labels. The third reviewer sees both submitted label arrays in each case, supplies final labels, nonempty rationale and completed:true; never edit the preserved reviewA/reviewB comparisons or reviewer hashes. The review hashes bind serialized parsed packets; the bundle SHA256 binds exact frozen bytes. No candidate outputs are provided to reviewers. After freeze, use bundle.json and sha256.txt as generated, without editing or reformatting.

### Label schema (illustrative syntax only)

Each labels array contains objects:
- positive or negative: kind, from (lowercase canonical dependent name), expressionKey, evidence.
- exact-conflict: kind, from, expressionKey, evidence, positiveEvidence, negativeEvidence. For the same asserted and denied expression, use this label instead of separate positive/negative labels. Preserve both distinct claims; shared alias context is allowed.
- source-review: kind, evidence. For a genuinely unresolved interpretation, retain its exact source evidence.
- logical-review: kind, from, reason (entailed-denial, overlap-review, qualifier-review, analysis-limit), evidence, positiveEvidence, negativeEvidence. This is scored separately from extracted claims, so an exact conflict can also carry a logical-review label. Evidence is the union of the two polarity lists.

Evidence items are { "span": [start, end], "text": "verbatim source substring" }; positions are zero-based UTF-16 offsets, end exclusive. Include complete relationship lines and required context (such as the explicit alias statement) for this first pilot; do not normalize CRLF or trim source. For exact-conflict and logical-review, evidence equals the union of the two polarity lists. Expression keys use name:required, name:included or name:approved, with explicit canonical and(...) / or(...) groups, children sorted lexicographically, duplicate and same-operator nesting flattened. Example syntax: and(audit:required,or(consent:approved,login:required)). This bounded format supports up to 8 nested levels and 32 leaves; unsupported natural-language constructions must be reviewed rather than forced into a tree. No automatic completion or labeling.

score uses the actual isolated semantic research extractor and expression evaluator with no hypothetical facts, not default Qwen inference or a deployed browser module. Output report.json contains per-category TP/FP/FN, precision/recall/F1, exact evidence matches, per-case prediction evidence, two-reviewer exact evidence-set comparison (A relative to B), runtime and candidate file hashes. Undefined metric denominators are null. Exit 0 means measurement completed without runtime errors, not threshold acceptance. Source-review and logical-review identities include exact evidence, so their metrics require exact spans. Keep report private. Structural checks cannot establish genuine authorship, independence or permission. No acceptanceAdmitted flag is ever true, humanReviewsVerified remains 0, and approvalAutomation stays locked. The full-brief 100-case v031 gate remains separate and unchanged.

Pilot evidence: run node --test tests/dependency-pilot.test.js. Actual Windows Node CLI rehearsal uses six already-versioned synthetic development conversations, hand-written test labels, two separate packets and one deliberate reviewer disagreement; freeze and score use real parser/evaluator, no model calls. No independently authored source or reviewer submission exists in this rehearsal. The temporary test packets are cleaned up, logs are retained in ignored local-data/verification/dependency-pilot. Do not count these six cases toward human acceptance. Next human action: coordinator obtains voluntary permission-cleared source families and actual reviewer submissions.
