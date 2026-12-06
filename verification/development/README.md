# Frozen development prediction export

Local-only adapter for previously executed Qwen development checkpoints. No human labels are generated.

From the repository root:

\`\`\`sh
node verification/development/frozen-predictions.cjs packet.json checkpoints/ blank-review.json predictions.json
\`\`\`

The checkpoint directory must contain its original manifest.json and per-case checkpoint JSON files. Use an unmodified blank reviewer packet. Output must not already exist. The adapter verifies the packet hash, selected source identities, revision/model identities and exact UTF-16 evidence. Missing-information records are excluded from span scoring; failed inference remains an error. Keep output local and separate from blind review materials.

After authentic independent review and adjudication, use the existing verified intake and scoring workflow in verification/v030/README.md and verification/v020/review-intake.cjs. Do not invent permission declarations or reviewer attestations. The development subset requires explicit development-only treatment; never report it as the 100-brief unseen acceptance benchmark. The existing scorer measures exact field/status/span matches, not all semantic equivalences. Obtain reviewer judgment for disputed equivalent spans and omissions. No production release or ScopeGuard unlock is authorized by this adapter.

## Owner development review
Open owner-reviewer.html and import your blank development review packet or saved owner progress. No manual reviewer ID is required. Review the source, select evidence, record decisions, mark complete and export unfog-owner-review-complete.json. You may consult a separate model evaluation. Exports are owner-assisted development feedback, not independent adjudication; the independent intake rejects them. Use the separate canonical reviewer for genuine independent acceptance.

## LLM-reviewed meaning alignment (confirmed records only)
Run node verification/development/meaning-alignment.cjs packet.json results.json review.json report.json. Packet cases include id, source, sourceSha256, reference (confirmed source-backed records), and excluded (source-backed exclusions). Results bind packetSha256 and provide one browser row per case with id, functional, and result.source and result.confirmed when successful. Review binds the exact packet and result SHA-256 hashes, reviewMode: llm-equivalence-development, acceptanceAdmitted: false, and one case judgment with notes and explicit equivalence groups. Each group has zero-based references and predictions index arrays and a nonempty meaning rationale. Every index may appear at most once. Unpaired records are unmatched. Field-aware scoring credits a group only when all fields agree. This is conservative accounting of LLM judgments, not automatic semantic verification; the strict independent scorer remains unchanged. Freeze references before executing the holdout, never tune on its first-use results, and keep raw judgments local.
