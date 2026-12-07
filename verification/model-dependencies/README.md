# Model dependency extraction experiment (2026-12-06)

Status: rejected for promotion. Isolated local evaluation, not used by the application runtime.

Run from the repository root:
node --test tests/model-dependencies.test.js
node --test 'tests/*.test.js'
node verification/model-dependencies/run.cjs qwen3.5:0.8b bb84a8ada44e0cccc22044e217669bae123edc5f886e3c30379d9a521cdcf8ef local-data/verification/model-dependency-evaluation/<new-output-dir>

The source packet is fixtures/generative-synthetic.json (original frozen local copy retained). It contains eight synthetic, assistant-authored conversations and 12 reference dependency groups, NOT independently adjudicated human labels. Freeze the input bytes; a changed packet must get a new SHA-256 and separate report. Exact group matches include direction, complete prerequisite set, mode (all/any), and condition; grounded scoring additionally requires the labelled evidence line. Missing/error cases remain visible. Proposal evidence validation checks schema, declared endpoints, source spans, relation cues, exclusions, grouping and approval cues; these are not proof of semantic correctness. No proposal can activate scope or approve a change.

Qwen 3.5 0.8B: all 8 cases completed, 0 of 12 groups proposed/correct, recall 0%, precision undefined, F1 0. Deterministic baseline: TP 3, FP 0, FN 9, precision 100%, recall 25%, F1 40%. Qwen 0.8B p50 264 ms and p95 15346 ms (8 observations). SHA256 of qwen08/results.json: 8E0DBCA43883D26320A9DCB484829638B42E4FDD5BCAF0BFE5421FA82A4765EA.

Qwen 2.5 3B: comparison stopped after repeated 45-second inference timeouts. Six recorded cases: four returned responses, two timeouts, two remaining cases without complete records. Eight incorrect raw candidates, eight rejected, zero accepted. On the four returned responses: TP 0, FP 8, FN 3; raw precision and recall 0%. No complete-corpus 3B estimate. Rejections include invented approval conditions and example/injection/negative evidence. The exact experimental Node process was stopped, not the shared Ollama service. SHA256 of qwen3b/results.json: 334448CC7C651BD9591B737FEDAF05D117093AE836308D9C4A9A12211E6EF36F. See partial-status.json.

Independent acceptance remains blocked. Obtain permission-cleared real conversations that were not used during development; have at least two independent human reviewers label direction, groups, conditions and evidence without seeing each other's labels or model outputs. Adjudicate disagreements separately and freeze the resulting private dataset before running the candidate. Report group-level precision, recall, F1, evidence accuracy, forbidden-confirmation counts, timeout/error counts and latency separately. Do not substitute the synthetic fixtures or the eight validator tests for independent acceptance. Keep the verified deterministic scheduler and ScopeGuard lock unchanged.
## Bounded classifier experiment (2026-12-06)

Status: failed promotion gate; retained as isolated research. The original remote execution timed out before writing its runner. A fresh execution verified the unchanged frozen packet and completed all seven conversations, with six actual Qwen 3.5 0.8B calls. The fabric-library case generated no admissible relation candidates and required no model call.

Run from repository root:
node verification/model-dependencies/run-bounded.cjs qwen3.5:0.8b 95e7d292fe485b8c1071a9d1b796671e64f6c31159807e178d4ebf0ca67fef4a local-data/verification/bounded-dependency/NEW_OUTPUT_DIR

Both synthetic input packets now reside in fixtures/ with exact bytes preserved by .gitattributes; the runners read those versioned copies. Outputs stay ignored in local-data. Input labels are assistant-authored development references, not independent human adjudication.

Model digest: de63045f29755d4721c09d54c9b45c2dadb644f4fd7d604d4cac90d96049971c.
Raw local result SHA256: D6D34C25F8175A10B401A34769902A33E6900F4AAA36443F6FDFCFAD85A02049.

| Approach | TP | FP | FN | Precision | Recall | F1 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Existing deterministic | 2 | 0 | 10 | 100% | 16.67% | 28.57% |
| All candidate options | 12 | 14 | 0 | 46.15% | 100% | 63.16% |
| First option without model | 8 | 4 | 4 | 66.67% | 66.67% | 66.67% |
| Qwen selections | 7 | 5 | 5 | 58.33% | 58.33% | 58.33% |
| Baseline union with Qwen | 7 | 5 | 5 | 58.33% | 58.33% | 58.33% |

Per-case correct/expected: ceramic-coop 3/3; community-theatre 1/1; book-exchange 1/1; botanical-survey 0/2; fabric-library 0/0 (correct abstention); repair-fleet 2/3; oral-history 0/2. The model chose C1 in 11/12 groups, reversing five relationships. All candidate spans were source-validated; grounded hybrid scores equal group-level scores. No inference errors. Median call 304 ms, P95 8562 ms (six calls; too small for a stable latency estimate). No mutation of the input brief; actual ScopeGuard assessment remained locked.

Candidate coverage is not candidate precision. Exact references and constrained output do not prove correct direction. The baseline union is an evaluation only; it is not safe conflict arbitration. The experimental module has no runtime route or scheduler integration. Candidate ordering bias, unresolved alias ambiguity, mixed logical conditions, conflicting directions and real independent labels remain blockers. Do not promote or tune on this packet as an untouched holdout. The default deterministic scheduler remains the only application path. Independent acceptance remains 0/100 verified briefs. This is a development consolidation, not production approval or deployment.

### Main consolidation verification
- Fresh Windows Node suite: 894/894 passed. Actual Edge/Node/Ollama browser replays: semantic dependencies 8/8, scheduler 9/9, static preview 9/9, historical ScopeGuard 5/5 (eight analyses), lifecycle 10/10 including real unavailable-model recovery. Zero page errors reported in passing browser runs. Existing frozen fixtures were replayed without expectation changes. These are development regressions, not independent acceptance.
- Review limitations: the bounded classifier selects almost exclusively the first option, and a union of baseline plus model results is not safe conflict arbitration. The deterministic graph remains bounded; multiple unresolved references, rendering/validation of auxiliary evidence, and worst-case recomputation cost need additional audit. No claim of general semantic correctness or production readiness. No automated approval, no deployment.
## Directional evidence and order-reversal experiment (2026-12-06)

Status: research only; reject model promotion. New nine-case, 14-group synthetic development packet frozen before implementation. No independent human adjudication. The mixed AND/OR example is intentionally outside the simple-group target. Source packet: fixtures/directional-synthetic.json, SHA256 5D371DE1CB2EFA15EEB8CADFB5029E3EA1A352AC3294E087DC3F4027FEC2AFBD.

Reproduce:
node verification/model-dependencies/run-directional.cjs qwen3.5:0.8b 5d371de1cb2efa15eeb8cadfb5029e3ea1a352ac3294e087dc3f4027fec2afbd local-data/verification/directional-dependency/NEW_OUTPUT_DIR

The first execution stopped at the hash check because the command contained a transposed hash character; the input bytes remained unchanged and the corrected command completed. Model digest: de63045f29755d4721c09d54c9b45c2dadb644f4fd7d604d4cac90d96049971c. Local result SHA256: 6211C587D37B3B87CB26D6CE1E9235D626EC664E9D4A5A0E986AD080945C307B.

| Method | TP | FP | FN | Precision | Recall | F1 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Existing extractor | 0 | 0 | 14 | undefined | 0% | 0% |
| First candidate | 8 | 5 | 6 | 61.54% | 57.14% | 59.26% |
| All candidates (coverage diagnostic only) | 13 | 16 | 1 | 44.83% | 92.86% | 60.47% |
| Directional rules | 12 | 0 | 2 | 100% | 85.71% | 92.31% |
| Qwen original order | 7 | 6 | 7 | 53.85% | 50% | 51.85% |
| Qwen reversed order | 6 | 7 | 8 | 46.15% | 42.86% | 44.44% |
| Qwen agreement | 2 | 2 | 12 | 50% | 14.29% | 22.22% |
| Directional rules + consensus | 12 | 0 | 2 | 100% | 85.71% | 92.31% |

Per-case directional correct/reference: music-school 2/2; river-watch 3/3; seedling-swap 1/1; astronomy-club 1/2; community-bakery 2/2; textile-workshop 0/0 (no proposals); bird-rescue 1/1; heritage-map 1/2; makerspace 1/1. No candidate for contingent-on phrasing; held-up-until candidate lacked deterministic direction and the two model selections disagreed. All candidate evidence offsets validated against source; grounded hybrid score matched group score. No brief mutations; ScopeGuard advisory lock remained intact in actual assess calls.

16 actual inference calls, zero errors. 13 comparable groups, nine disagreements (69.23%), two correct agreements, two incorrect agreements that conflicted with rules. Median paired-call time 873 ms; P95 11068 ms across eight model-using conversations. Two-pass reversal with relabelled positions detects observed order disagreement, not all possible permutations or intrinsic invariance. Rules override contradictory model choices; unresolved same-direction consensus remains review-only. No incremental model gain. Do not promote either experimental method based on this small synthetic benchmark. Candidate coverage, correct grouping, mixed conditions, denial/contradiction semantics and independent human labels remain limitations. No training or tuning on this measured holdout.

Fresh Windows tests: initial 894/894; new behavioral red 1/8, green 8/8; total 902/902; actual Edge static 9/9; historical ScopeGuard browser 5/5 (eight successful analyses), zero page errors. No application runtime file changed or experimental module imported by it. Manual standards/spec review only (no independent subagent review available). The experimental adapter duplicates some earlier model request mechanics, and deterministic cue coverage is bounded; neither is release-ready.

## Nested deterministic semantic dependency research (2026-12-06)

Status: isolated research; no runtime import, scheduler integration, deployment or approval unlock. The parser preserves explicit AND/OR trees and leaf conditions, canonicalizes associative/commutative groups, resolves exact aliases and immediately adjacent same-speaker explicit topic references, and retains positive and negative evidence for exactly matching contradictory expressions. Mixed unparenthesized operators, unresolved identities, contradictory grouping markers and malformed expressions abstain. These are advisory dependency claims, not actual eligibility or verified authority.

Reproduce with new output directories:
node verification/model-dependencies/run-semantic-research.cjs f797ca6a38b2b5ab89bee7bd61cbf55b1509068aa665535a940a956a368e3e61 local-data/verification/semantic-research/NEW_RUN
node verification/model-dependencies/run-semantic-research.cjs 5d371de1cb2efa15eeb8cadfb5029e3ea1a352ac3294e087dc3f4027fec2afbd local-data/verification/semantic-research/NEW_HISTORICAL_RUN historical

Frozen new 24-conversation packet: fixtures/semantic-research-synthetic.json (SHA256 F797CA6A38B2B5AB89BEE7BD61CBF55B1509068AA665535A940A956A368E3E61). Assistant-authored development labels, not independent adjudication. Prior directional positive-group TP8 FP7 FN8: precision 53.33%, recall 50%, F1 51.61%. Candidate TP16 FP0 FN0; conflict TP4 FP0 FN0; 24/24 exact cases on first execution and unchanged replays. Prior nine-conversation packet retains original bytes and labels: prior TP12 FP0 FN2, final candidate TP14 FP0 FN0. First historical replay TP13 FP0 FN1 exposed leading-before regression; corrected through two red/green tests. Review also exposed capitalized plural shared approval and mismatched either/both markers (13/15 red, 15/15 green). New targeted final 17/17, full suite 919/919. All candidate and conflict evidence spans verified, repeated extraction identical, original brief unchanged, actual ScopeGuard assess lock preserved. New versioned run median 0.1504 ms and P95 3.8856 ms across 24 source-only extraction calls; small sample, not an application latency measure.

First new result SHA256 D7FE89FA7C598CD5135974109E3DC80386C4F2E561B3546E510F81C605BD2EC8; first historical result DB38F1169B4BC80B3AB9B48495CD418CBE5BC9786D224FDBB7E49119A3C5A3C4; versioned new result 390B3DD9230ACC32DB0DD7E3D85AD6ACB17352532C5293D33B4CBF36245A6406; versioned historical result 6784F9A4BB747E6A80C95F3ABDA2F2EFD6DDC26802A9E0267977038F66DE9D63. Raw reports remain in ignored local-data. Actual existing Edge static 9/9 and live ScopeGuard 5/5 (8 analyses), no page errors; those browser checks concern unchanged default behavior, not the new experimental parser.

Manual review limitations: exact-expression contradiction detection is not logical entailment checking (e.g. denial of a necessary leaf inside an AND tree); bounded English grammar and topic resolution do not cover unrestricted discourse, multi-sentence quotations, indirect negation or all aliases. Nested conditions are represented, not yet evaluated by the scheduler. No independently labelled benchmark has been obtained. No general accuracy claim. Keep all measured synthetic cases out of future independent acceptance.

### Dependency-specific independent review protocol

Use the existing permission-cleared source collection and blinded review workflow in verification/v030 and verification/v031. For this dependency research, collect at least 100 new full conversations with independently authored, distinct document families, including negative/no-relation examples, nested expressions, alias ambiguity, corrections, conflicting speakers, and approval claims. Two independent human reviewers separately mark each source-linked relationship (dependent name, AND/OR tree, leaf condition required/included/approved, exact UTF-16 evidence spans for dependent, prerequisite, alias and direction, polarity, conflict evidence, or explicit abstention reason). A third reviewer adjudicates disagreements without model predictions. Require documented source permission, reviewer independence, adjudication and family isolation; keep reviewer identities and source packets private and outside Git. Freeze exact adjudicated bytes before scoring; report exact group precision/recall/F1, evidence accuracy, conflict precision/recall, abstentions, false activation and runtime separately. Do not derive independent gold from these fixtures or model output. Existing full-brief acceptance and release gates remain unchanged. No reviewer submissions or independent dependency results exist in this run.

## Dependency-expression evaluation research (2026-12-06)

The isolated evaluateDependencyClaims(source, facts) interface parses the existing research expressions, evaluates AND/OR with true/false/unknown, and detects overlapping positive and negative claims for the same dependent. Facts are hypothetical, exact named condition inputs; conflicting/missing facts remain unknown, approved leaves always unknown. Negative claims do not change facts. Multiple positive assertions are treated as cumulative conjunctions for research; source ambiguity blocks conditions-met. No runtime route, scheduler import, authenticated approval or automatic scope change.

Logical comparison uses bounded Boolean assignments for the positive conjunction P and denied expression D. When P implies D, classify entailed-denial. When exact atoms overlap but implication fails, retain a counterexample and classify overlap-review (not proof of logical contradiction). Same names with only differing conditions trigger qualifier-review. Unrelated denials do not trigger a conflict. At most 12 atoms per comparison and 65,536 assignment evaluations per brief; exceeding this budget triggers analysis-limit. All related evidence retained; source reviews conservatively affect all named decisions. This is monotone propositional research, not general natural-language entailment, correction chronology, cross-dependent constraint solving or verified approval. No performance or release claim.

Reproduce: node --test tests/dependency-expression-evaluation.test.js
Full suite: node --test 'tests/*.test.js'

Verified red 0/14, green 14/14; final focused 19/19 including 54 hand-labelled three-state truth-table checks, four-stage source revision through actual engine and ScopeGuard assessment, a non-implication witness, malformed input rejection and 33 unchanged frozen application conversations (all four previously labelled exact conflicts preserved, no conditions-met without hypothetical facts, source evidence exact). Full suite 952/952. The 33 conversations are existing synthetic fixtures, not new independent accuracy evidence. Actual static Edge 9/9 and default live ScopeGuard browser regression checked separately; the experimental evaluator has no application runtime integration. All raw outputs under local-data/verification/expression-evaluation. Manual standards and specification review; independent subagents unavailable.

Independent collection is the priority. See independent-review-handoff.md for a coordinator invitation and blank annotation worksheet extending the existing v030/v031 permission and blinded review process. No reviewers contacted, consent collected, independent packet obtained or independent metric measured in this run. Existing full-brief and dependency acceptance gates remain closed. Do not expand synthetic accuracy benchmarks as a substitute for human review.

## Dependency human-pilot tooling (2026-12-06)

An offline coordinator CLI now prepares blank blinded packet copies, verifies distinct declared identities, exact source spans, source and manifest hashes, canonical expressions and complete review submissions; binds preserved reviewer comparisons to adjudication, freezes a private bundle and scores the actual isolated extractor/evaluator. It refuses undersized/duplicate-family packets, known versioned synthetic inputs in human mode, altered comparisons, wrong hashes, repository paths (including resolved junctions), and existing output directories. No network calls or production integration. See independent-review-handoff.md and pilot-manifest-template.json for the manual review interface. This is not a mechanism for obtaining consent or authenticating reviewers. Manual JSON annotation is a pilot limitation. Source hashes and declarations cannot prove human independence, complete source-family isolation or actual blinding.

Development rehearsal: 11 core tests initially fail on missing functionality then pass; separate real CLI workflow initially fails before implementation then passes. Final focused suite 12/12, using six existing application conversations (nested, conflict, alias, source review, absence, denial), simulated reviewer disagreement and exact evidence scoring. Private simulated artifacts cleaned by the test. No new accuracy corpus, no actual human submissions and no independently labelled metric. No human pilot cases admitted; full-brief acceptance 0/100 remains unchanged. Manual review of code and scope only; no independent subagent review. Keep runtime and approval gates closed.

## Owner-reviewed public-source development experiment (2026-12-06)

The owner requested public-source LLM-assisted development review, not faculty recruitment. Independent human certification remains distinct; do not unlock the runtime. Four project URLs and 18 factual paraphrased statements are preserved in fixtures/owner-public-derived.json, SHA256 A14FBC2448F291DF16DA817668F22A92E1DAFAE7C8FB74D5177C286C78021F0F. These are not full original briefs or demonstrably unseen by the models. Never use the packet for independent acceptance or a future untouched benchmark.

Reproduce using a new output directory:
node verification/model-dependencies/run-owner-review.cjs verification/model-dependencies/fixtures/owner-public-derived.json a14fbc2448f291df16da817668f22a92e1dafae7c8fb74d5177c286c78021f0f local-data/verification/owner-review-pilot/NEW_RUN

Separate blind calls: Gemma 3 1B all 18 confirmed, Llama 3.2 1B one confirmed and 17 context. Agreement 1/18 (5.56%). Qwen 2.5 3B Instruct adjudicated 17 disputes as 15 confirmed and two context. Actual default Qwen 3.5 0.8B plus engine extracted all four briefs with exact spans, no recorded errors, adapter times 577/474/420/492 ms. Against unapproved adjudication: confirmed TP6 FP2 FN10 (precision 75%, recall 37.5%); unclear TP0 FP10 FN0; context TP0 FP0 FN2. Statement-level projection gives confirmed precedence over unclear, then context. It is not atomic-field accuracy or forbidden-confirmation scoring. Mixed statements require separation. Reviewer collapse and missed tentative/historical distinctions disqualify the reference set; all 17 disputes remain owner-pending. Do not treat these provisional scores as accepted accuracy. OpenSearch possible implementation incorrectly confirmed by runtime. Raw evidence retained in ignored local-data; no runtime tuning or integration in this experiment. No human certification or deployment.

## Owner-approved development repair (2026-12-06)

Exact owner decisions in fixtures/owner-approved-decisions.json, SHA256 6938E1E0BDCCA25408027F6A25845164C72D1EBABA5CDEB22BBE2FC43EAF1B0D. Original source bytes unchanged. D1 was agreed by both reviewers but not explicitly owner-approved and is excluded from the owner score. T1/T5 approved as split, not as individually labelled subclauses; exact substrings T1a/T1b/T5a/T5b with proposed labels remain pending. Do not silently admit them. No independent human certification.

Baseline historical actual run against the newly approved subset: 6/15 correct (confirmed TP5 FP2 FN4; two false confirmations). Added bounded descriptive context, speculative implementation/illustrative scope safeguards, explicit security review/evaluation duties, quantified test coverage and bounded travel/expense approval constraints. Focused red 6/23, green 23/23. Full suite 1010/1010.

Actual Qwen3.5 0.8B default adapter + engine + ScopeGuard assessment on unchanged four-source packet: 15/15 approved statement-level matches, confirmed TP9 FP0 FN0, unclear TP2 FP0 FN0, context TP4 FP0 FN0, zero errors/false confirmations, exact source spans, approval locked. Three model calls, one brief deterministically resolved (grants-api); observed per-case adapter times 15974/21411/4/21933 ms (low-memory machine; not latency acceptance). Raw report SHA256 8BE8E0F05D19A6A3E360C34217E9A85FE56664184FD9CB8321FB02727C00642E. D1 confirmed, unscored. All four pending subclauses projected unclear, so proposed mandatory portions remain unresolved. Statement projection is coarse, not atomic field scoring; tuning on these cases precludes treating them as unseen acceptance. No deployment or approval unlock.

Reproduce with a fresh output directory:
node verification/model-dependencies/run-owner-approved.cjs local-data/verification/owner-review-pilot/NEW_APPROVED_RUN

The runner pins both original source and exact owner decision bytes. It does not certify reviewer provenance or general semantic accuracy. Fresh owner-reviewed public-source validation remains separate.

Additional browser verification: rebuilt static Edge 9/9. Initial live ScopeGuard replay passed SG01-SG03, failed SG04/SG05 with empty assertion errors before successful analysis timing was recorded; no page errors. Diagnostic retry of those exact two unchanged fixture cases passed 2/2 (three analyses) with no page errors. Root cause of initial intermittent failure not established; not a clean 5/5 first-pass run. No claim of live runtime reliability or production readiness.

## Owner-approved atomic decomposition (2026-12-06)

The owner explicitly approved T1a confirmed, T1b unclear, T5a confirmed and T5b unclear. This decision is stored separately in fixtures/owner-approved-atomic.json, SHA256 4B2640845FF064486428E147F62B85654861DB18E3D7F1C70C7594D4C64228B3. Original source and first owner decision files remain byte-for-byte unchanged. D1 remains unscored. The runner verifies all three hashes; --atomic scores 19 approved decisions and requires four exact, nonoverlapping atomic evidence records with the correct statuses. The legacy invocation still scores the original 15 decisions.

Reproduce:
node verification/model-dependencies/run-owner-approved.cjs local-data/verification/owner-review-pilot/NEW_ATOMIC_RUN --atomic

Implementation: bounded contract-term frame splits a mandatory base/initial contract duration from an explicitly optional renewal or extension suffix, preserving original UTF-16 offsets. Development/testing/staging host directives can resolve independently of an explicitly unresolved environment. No generic semantic decomposition claim: only these guarded English forms are deterministic. Unrecognized compound conditions stay with the existing extractor. Inherited optional context, assumptions, funding conditions, question forms, and injection remain protected in the focused tests.

Observed red 10/18, green 18/18; full suite 1028/1028, zero failures/skips. Real Qwen3.5:0.8b adapter plus engine and ScopeGuard completed all four public-derived briefs: 19/19 approved statuses; confirmed TP11 FP0 FN0, unclear TP4 FP0 FN0, context TP4 FP0 FN0, zero forbidden confirmations/errors. Four exact atomic spans, 4/4 strict matches. TDRS and Grants API used zero inference calls; Data.gov and FAC one each; measured adapter times 6172/588/3/5 ms. This is a development replay of previously reviewed/tuned data, not unseen or independent-human acceptance. Raw report SHA256 7121F02250AF24D616F46CE21E76DFBE0A84D7F4F448244D7D0C08D2143BB994 retained under ignored local-data. Runtime approval lock remains unchanged. No deployment.

Static regression: rebuilt allowlisted preview and exercised real Edge at loopback, 9/9 checks passed, zero page errors. This is not a live-model browser verification; live extraction evidence is the actual adapter + engine + ScopeGuard assessment reported above. The earlier intermittent ScopeGuard browser failure has not been resolved or retested in this change.

## Fresh ten-source development evaluation (2026-12-06)

Evaluated unchanged commit 440559ed4156e20bb9ef3867bff17daef404675e. Ten new public issue/document samples, 29 factual paraphrases, not complete briefs; some sources are indexed excerpts rather than full pages. Multiple samples share the same project family with each other and prior development work. No training-set novelty or independent adjudication claim. No runtime edits before/during/after this run. Source and assistant-proposed reference frozen before inference; reference not supplied to candidate or reviewers. All owner decisions from earlier packets preserved unchanged. New labels remain owner-pending.

Versioned exact bytes (fixtures/):
- owner-fresh-ten-source.json: 40B30F5A92970E90FE2C0AFC42DAFEDBB044A2580377E0599105C70368D1728C
- owner-fresh-ten-proposed.json: F36379A0CE50D32414A9BD10188124020BAEA64331DF4292AEAD0DA2E09442AC
- owner-fresh-ten-measured.json: 3539F81A364FA91BA718325759B750D627B67EA982B2A0E5773942C438F7DDEC
- owner-fresh-ten-comparison.json: C36EE93A45A59B4E215629FFDE46A276477A3D07E35924B99876C7DD1A32D668

Actual separate calls: Gemma3 1B and Llama3.2 1B each classified 29/29, agreeing on only 2/29 (6.90%). Qwen2.5 3B Instruct adjudicated 27/27 disputes, largely repeating Gemma's labels. Reviewer qualification failed. Against unapproved model adjudication, default Unfog confirmed precision 81.25%, recall 50%; against pre-frozen assistant proposals, 13/29 correct, confirmed TP7 FP9 FN6 (43.75% precision, 53.85% recall), unclear TP6 FP7 FN6 (46.15% precision, 50% recall), context TP0 FP0 FN4 (precision undefined, recall zero). Nine provisional false confirmations; no gold/owner accuracy claim. All ten default-adapter executions completed without recorded errors, with exact extracted spans. Adapter latency 9239/423/509/520/438/421/427/414/492/370 ms. Statement-level projection gives confirmed precedence over unclear; it does not measure atomic coverage, field accuracy, or whether every condition is retained. The older runner does not perform a separate browser or ScopeGuard check. No new live browser verification. ScopeGuard and release gates remain unchanged.

Reproduce with a new local output directory:
node verification/model-dependencies/run-owner-review.cjs verification/model-dependencies/fixtures/owner-fresh-ten-source.json 40b30f5a92970e90fe2c0afc42dafedbb044a2580377e0599105c70368d1728c local-data/verification/owner-fresh-ten/NEW_RUN
node verification/model-dependencies/score-owner-fresh-ten.cjs local-data/verification/owner-fresh-ten/NEW_RUN/result.json local-data/verification/owner-fresh-ten/NEW_COMPARISON.json

Alternatively score the versioned measured file. This validates frozen input hashes, per-case coverage and evidence slices, then compares stored statement projections against pending proposed labels. It is a diagnostic scorer, not an acceptance gate. Failures include scope-wide withdrawal, struck-out criteria, deferred features, context misclassification and mandatory conditional behavior. Do not tune to unapproved labels or reuse this packet as untouched evaluation. Owner review next; no faculty recruitment, deployment, approval unlock or claim of independent acceptance.

## Work-level scope hold and deferral regression (2026-12-06)

Starting revision 3a5d1c04fdbc5d4dfeab2839920496b2cf4f6894. The prior 29 proposed labels remain unchanged and owner-pending. No owner approval inferred. Implemented bounded explicit work-level non-pursuit detection, and scoped deferral/struck-out/outside-work notices kept intact and classified for review. For a recognized work-level non-pursuit notice with ambiguous affected identities, prior confirmed records become unclear with a clarification question. This conservative hold is not a proof of specific revocation, can over-hold earlier unrelated requirements, and does not establish authorization of subsequent work. Ordinary runtime deferral and named exclusions do not trigger a blanket hold. No general discourse resolution or new authenticated approval.

Behavioral tests: initial test helper failed on non-string evidence; corrected helper only, red 3/11 then green 11/11. Full suite 1039/1039. Tests cover work/project non-pursuit, removed acceptance criteria, deferral, named exclusions, ordinary runtime deferral, conditional/hypothetical examples, later unrelated work, exact source evidence and locked ScopeGuard assessment.

Live default Qwen3.5 0.8B adapter + engine + actual ScopeGuard assessment (not browser): all ten existing samples and three new samples executed, zero recorded errors, exact source spans checked, approval locked. Regression against unchanged pending labels 19/29 (previous 13/29), confirmed TP7 FP3 FN6 (precision 70%, recall 53.85%), unclear TP12 FP7 FN0 (precision 63.16%, recall 100%), context TP0 FP0 FN4. Provisional false confirmations 9 -> 3 (three historical/context errors remain). Connectivity 0/3 -> 3/3, opportunity editor 3/4 -> 4/4, authorization study 2/3 -> 3/3, ephemeral cluster 1/3 -> 2/3. No claim of improved confirmed recall. Previously owner-approved atomic packet replayed independently: 19/19 statuses, 4/4 exact atomic spans, zero forbidden confirmations/errors.

Three new indexed public issue excerpt paraphrases, not full briefs, frozen before runtime implementation, with assistant-proposed labels withheld from candidate. Sources: vibexp/vibexp issue 688, kuhlman-labs/fishhawk issue 2512, kirakosyan/word.net issue 31. Fresh evaluation 4/8 (confirmed TP1 FP0 FN4, unclear TP3 FP4 FN0), no provisional false confirmations, four mandatory requirements withheld. Failed accuracy target; no generalization claim. No new reviewer model qualification or owner-approved references. Source novelty is relative to this repository's evaluation packets, not demonstrated model training isolation.

Exact bytes in fixtures/:
- work-scope-fresh-source.json: EFFFFAEA5FAD4608BDB8ED54318EC41C2A7299CA45F4402B810BCF5CAB3E96C6
- work-scope-fresh-proposed.json: 5D7B5D14A247C5DA96E0594B697906D6C8A6839416C0C5E21CFA6E9AD17B8FD4
- work-scope-regression-measured.json: EE2741D5BF243D1175D21F1A73D83FF5EAB6ADB6A5F45408DC4DA835B63C10F7
- work-scope-fresh-measured.json: 8630EC32A7F0812443062354F8B9F2D6281FB22D76431EE915D695A6B7BDDB34

Reproduce:
node verification/model-dependencies/run-work-scope-review.cjs regression local-data/verification/scope-hold/NEW_REGRESSION
node verification/model-dependencies/run-work-scope-review.cjs fresh local-data/verification/scope-hold/NEW_FRESH
node verification/model-dependencies/run-owner-approved.cjs local-data/verification/scope-hold/NEW_APPROVED --atomic

Runner checks original source and reference hashes, source-span validity, ScopeGuard lock, model digest, and unchanged runtime file hashes during scoring. Statement projections remain coarse; not atomic-field completeness or human-certified acceptance. Runtime hashes record actual working-tree bytes (line endings can differ on checkout). Manual review only; no independent subagent review or new live browser test. Prior intermittent browser failures remain unresolved. No deployment or release-gate changes.

## Owner-approved ten-source obligation and context repair (2026-12-06)

Owner explicitly approved all 29 unchanged proposed labels. Separate approval record owner-fresh-ten-approval.json (SHA256 77A0B69184E27E9A8043988C88D518B3007B770D2C92A43F68062E5A606A5AB2) binds the existing frozen source and reference hashes; original proposal retains its historical pending flag. This is owner-reviewed development acceptance, not independent certification. Runner regression mode now verifies that separate approval; fresh mode stays owner-pending. The existing summary field provisionalFalseConfirmations is retained for report compatibility; in approved mode its count is evaluated against owner-approved labels.

Repairs: bounded descriptive environment/status/history frames, optional-requirements list heading handling, explicit documentation maintenance and contributor verification duties, narrowly matched operational fallback and licensing conditions, and named language-shorthand removal with exact keyword and qualifier matching. Whole conditional clauses remain intact; conditional funding/scope approval stays unresolved. Source-preserving tests pass, and work-level withdrawal review is retained. Shorthand removal is deliberately narrow, not general semantic reference resolution.

Starting revision b1f1a02. Baseline 1039/1039. Focused red 6/23, green 23/23; live intermediate 27/29 (two false confirmations in path-clarity). Added three shorthand tests: 24/26 red, 26/26 green. Final suite 1065/1065, no failures or skips. Final actual default adapter + engine + ScopeGuard assessment on ten-source packet: 29/29, confirmed TP13 FP0 FN0, unclear TP12 FP0 FN0, context TP4 FP0 FN0. Earlier owner-approved atomic packet: 19/19, 4/4 exact atomic spans, zero forbidden confirmations. Separate prior three-source packet still 4/8, no provisional false confirmations, four required statements withheld. All 17 brief executions in final replays completed without recorded errors. No newly untouched packet was evaluated. No model reviewer qualification or release claims. The approved packet was used for repairs; its score is not independent or unseen accuracy. Existing approval lock unchanged.

Evidence: owner-fresh-ten-approved-measured.json SHA256 CBB71BAE1ABD2B6BA5C3E7F3B7A9D3DB550877350F3CC2A66F84E05F04A4C3E2. Local final atomic report SHA256 5C0CACABA13D4209F871CE53C270D9B6697E95F66E1B785D3C21E43A012A7FC2; prior three-source replay SHA256 1001B3308E69D3E11F38E00FE7CE1E1B1D86BE2813F5D8A9F84B83532D08C33F. Raw logs in local-data/verification/owner-ten-approved. Reproduce using run-work-scope-review.cjs regression NEW_OUTPUT, run-owner-approved.cjs NEW_OUTPUT --atomic, and run-work-scope-review.cjs fresh NEW_OUTPUT. Earlier intermittent live browser failures unresolved; no deployment.

Static preview verification: fresh allowlisted build and actual Edge loopback browser 9/9 checks passed, zero page errors. Not a live-model browser test.

## Maintenance-duty recognition (2026-12-06)

Starting revision ede152f. Bounded imperative frames recognize component removal, structured editing, preservation of existing interfaces/schemas, and verification/traceability artifacts without requiring a positive model label. Existing guard and inherited optional context run before recognition. Reconciliation no longer treats the identical recognized component-removal directive as its own withdrawal; other matching adverse statements still downgrade it. This is narrow English grammar and heuristic reconciliation, not general semantic decomposition or authorization to remove software. No approval gate changes.

Baseline 1065/1065; initial focused red 10/19; first repair 16/19. Added two removal reconciliation tests (17/21 red), then 21/21 green. Final suite 1086/1086 with zero failures/skips. Actual default Qwen adapter + engine + ScopeGuard assessment: 8/8 on prior three-source packet (previously 4/8; all four missed duties recovered), 29/29 on ten-source owner-approved packet, 19/19 on earlier owner-approved packet including 4/4 exact atomic spans. No false confirmations on those replays. Earlier three-source labels remain provisional, not owner-approved.

New frozen public-derived packet: 3 samples / 12 statements from mattpocock/skills issue 654, Ivannivi/e6client issue 70 (indexed excerpt only), CherryHQ/cherry-studio issue 16994. Source and proposed reference frozen before code change; not used for repair tuning. Factual paraphrases, not full briefs, no demonstrated model training isolation. Actual evaluation: 8/12 correct; confirmed TP3 FP0 FN2, unclear TP5 FP4 FN0, context TP0 FP0 FN2. Zero provisional false confirmations, two missed obligations and two background statements over-held. Proposed references remain owner-pending. Generalization target not met. All 20 brief executions across the four packets completed without recorded errors. ScopeGuard approval lock unchanged, exact source spans checked. No new live browser run, independent human certification or deployment.

Frozen files in fixtures/:
- maintenance-duty-fresh-source.json: 5377545EABD098A71C05BE06A6D717D21058014103AB4DA90FD7DDF24A2A4054
- maintenance-duty-fresh-proposed.json: 0D57ED9921B55A2F6F8700025FC47F5E4D999189439F35709738CC41D975277C
- maintenance-duty-regression-measured.json: 11BAAEBE8383A0F41EFDF3CDED3950AED5D7494796F0BD9CA14E547146EC15D1
- maintenance-duty-fresh-measured.json: 8FD379F2CE35DFC8CD26E0479593808C75B2448C3B3C1FEAD8C3692E8F3D871C

Local approved-ten report SHA256 B8A484E5D25B1C7CE0AAD59A029DEC35FD56F3DD8834C482A389A152A3ABB754; approved-atomic report SHA256 8BDBC7B27C2502E19BBB8105074EA998B1F6F978D282E9F7EA4D3F56CF94ABFF. Reproduce using fresh output directories:
node verification/model-dependencies/run-work-scope-review.cjs fresh local-data/verification/maintenance-duty/NEW_EIGHT
node verification/model-dependencies/run-work-scope-review.cjs regression local-data/verification/maintenance-duty/NEW_TEN
node verification/model-dependencies/run-owner-approved.cjs local-data/verification/maintenance-duty/NEW_ATOMIC --atomic
node verification/model-dependencies/run-work-scope-review.cjs maintenance local-data/verification/maintenance-duty/NEW_UNTOUCHED_REPLAY
Manual standards and specification diff review, no independent subagents. Existing prior intermittent live browser failures remain unresolved. Do not relabel or tune to the new packet and call it untouched.

## Persistence and historical context (2026-12-06)

Starting revision 8684150. Added bounded lifecycle-aware state duties and explicit standalone completed implementation context recognition. Added guards for proposals subject to agreement, pending numeric ranges, and an explicitly historical manual workflow after the first live run exposed false confirmations. Existing safety guards and inherited optional contexts remain ahead of deterministic recognition. No general discourse-resolution or sensitive-data retention authorization claim. No release or approval-gate change.

Focused red 11/22, green 22/22; safety follow-up red 23/29, green 29/29; full suite 1115/1115. Actual default Qwen adapter + engine + ScopeGuard assessment: earlier approved packets 29/29 and 19/19, four exact atoms, zero incorrect confirmations; prior maintenance eight-statement packet 8/8. Earlier 12-statement packet improved from 8/12 to 10/12 after initial changes (two provisional false confirmations), then 11/12 after safeguards (one remaining false confirmation on test-inventory-3: instruction scoped to a proposed inventory). All five mandatory and both context statements in that packet correct on final replay. This remaining false confirmation prevents semantic acceptance.

First new frozen public-source packet: 6/12 (confirmed TP3 FP1 FN3), then 7/12 (TP3 FP0 FN3) after fixing historical manual-workflow misclassification. It is now development regression data, not untouched. Second untouched packet frozen after final runtime changes but before inference: 8/11, confirmed TP6 FP0 FN2, unclear TP2 FP3 FN0, context TP0 FP0 FN1; zero provisional false confirmations, 75% confirmed recall. All 26 final brief executions completed without recorded errors. Exact spans and ScopeGuard lock verified by runners. Both packets are issue-time factual paraphrases, not full briefs or proof of upstream implementation. One indexed excerpt in each packet; some project-family overlap; no model training isolation claim. New references remain owner-pending. No independent reviewer qualification, new live browser verification or deployment.

Frozen files in fixtures/:
- persistence-duty-fresh-source.json: BA79BA9F076A1823D56918693343549022A64EF62BF3A23771B64F0957C3F8B5
- persistence-duty-fresh-proposed.json: F2CA948F88AF6F11D0EAB55A0E2C22684EDC86DC369EDB62985C137DA92C83D8
- persistence-duty-holdout2-source.json: A34CC2DA9AA246BD71054A92F2A675E82E1B296EC0E4D6AD059168CF332B2D38
- persistence-duty-holdout2-proposed.json: 54384272882BF41E41798A6DE3EDB5FC102BEB3353BB693457ED35CADF85C504
- persistence-duty-first-measured.json: 25BA070E040988B5FD6A2968E15AEE7C6ED4CD1A07FB5D1D45A2AC5594D51627
- persistence-duty-maintenance-replay.json: 4FF1FC73C8E239C6B572F6DC7F5BF171E1FD925C59836D4863DDDA31BA5370A8
- persistence-duty-first-replay.json: 85ED68EF950375D9E0A5F6FAA63013482EF26CF0DA6E6681BADCB2CBDEBE599D
- persistence-duty-holdout2-measured.json: F1761607E32D28FA7E30253C3706AE715D3301E391488D6F8F79B4F52B31C68F

Local final regression SHA256 E6B8A21AD3B193B630F967389A20697C375D348F8F3D057DDDCD4D7E7EABBA22 and atomic SHA256 1C53C32C067F91E061B15091A28A26116436F5904DE5F201AFC74ECB29E32363. Reproduce via run-work-scope-review.cjs maintenance|fresh|regression|persistence|persistence2 NEW_OUTPUT_DIR (choose one mode) and run-owner-approved.cjs NEW_OUTPUT_DIR --atomic. Replays are not fresh evaluations. Manual diff review only; no isolated review agents. Earlier intermittent browser failures remain unresolved. Preserve all prior owner labels. Next priority: proposal-scoped task inheritance and operational checkpoint obligations; no promotion until untouched evaluation meets acceptance.

## Proposal-scoped duties and operational event frames (2026-12-06)

Base 7c7128d. Explicit proposed/tentative/unapproved governing prefixes now retain the full instruction as unclear. Added a bounded compositional recovery recognizer using action classes, object classes, temporal ordering, failure event and coordinated action roles; no dependency on an LLM positive label for matched frames. Added bounded assessment/documentation duties, without confirming adoption of candidate strategies. Existing inherited uncertainty and guards remain ahead of recognition. This is not unrestricted NLP: lexicons and grammar are bounded, action objects are shallow token classes, and unmarked cross-sentence proposal references are not resolved. No authority, deployment or approval-gate changes.

Focused tests red 11/23, green 23/23; complete suite 1138/1138. Actual default Qwen adapter + engine + ScopeGuard: maintenance packet 11/12 -> 12/12 with the remaining proposal false confirmation removed; persistence packet 7/12 -> 10/12; second persistence packet 8/11 -> 10/11; earlier eight 8/8; owner-approved ten 29/29 and atomic 19/19 including four exact spans. All five newly recovered mandatory duties across the two persistence packets matched; three historical/context statements remain unclear. All 28 brief executions completed without recorded errors. Zero false confirmations on historical packets. These are regression replays, not generalization evidence.

Fresh issue-time paraphrase packet frozen before implementation: vllm-project/agentic-api issue 71, NVIDIA-NeMo/Gym issue 3293 (indexed excerpt; full page unavailable). Actual 5/6, confirmed TP5 FP1 FN0; the milestone-ordering statement was confirmed against a proposed context label. No claim that this label is owner-approved or that original project implementation exists. This is a failed untouched acceptance measurement; no further tuning on it in this change. Public samples are not full briefs and model training isolation is unknown.

Frozen artifacts:
- event-duty-fresh-source.json D8DA367C8172D0044EDB4FA7239BA8F215876EDAAEBBB4090060E5DCABC513B9
- event-duty-fresh-proposed.json 0B7C51C95FCD34E6C3CDA5D380DF63E8DA869043ECD5E7305E2E08197C29EC03
- event-duty-event-measured.json 716D2B9D9A9D0535249BF61A3EC4CE77A4CFB1740390FC5F8AB19AD51D380A0A
- event-duty-maintenance-measured.json A159EC31370474423A0D6850C9F0BF0F1DA6CE6AAF547A1FD511BD765E06A887
- event-duty-persistence-measured.json 1FE5F0135FD96589932272316FE1236552C2526F217586C6204FE4D8B8FA2FAB
- event-duty-persistence2-measured.json B1C66990C9C0663CFF41810A0224BA982FB1122ABEED6867ECEED60E5D15DC03

Other reports retained in ignored local-data/verification/event-duty: live-atomic SHA256 D0294000344147D40646819C2A7FFCC8D89C80CA947329C9A539B370C010275D; live-regression E60DDEE75302DAB8C77F25350C1F9F4C2E00CCA74E4DCE7B4844248A8B08653A; live-fresh A6B4A075E37C8E781D1C89B1BF6A02B23A8EC27B6193827CFD2E548DCA985CCB. Reproduce with run-work-scope-review.cjs event|maintenance|persistence|persistence2|regression|fresh NEW_OUTPUT_DIR (choose mode), plus run-owner-approved.cjs NEW_OUTPUT_DIR --atomic. Prior owner approvals unchanged. Manual code review only, no independent agents or new live browser test. Next priority: distinguish descriptive milestone relationships from actionable dependencies, improve contextual reference resolution and broader compositional parsing. Generalization and independent reviewer gates remain closed.

## Discourse reference and ordering duties (2026-12-06)

Base d0168d0. Distinguish bounded standalone milestone/phase descriptions from explicit must/shall ordering obligations. The existing recovery-action parser now accepts a bounded actor and modal before checkpoint and conditional action sequences; complete source text is retained. A source-offset keyed provisional-topic prepass holds adjacent named or pronoun references to a recognized pending proposal as unclear. This is shallow, conservative reference matching, not general coreference or dependency-graph synthesis. Tracking resets on an intervening unrelated sentence, paragraph or speaker change and after three linked references. Ambiguous pronouns outside this window are not resolved and can still be incorrectly confirmed by existing model behavior. Bare schedule relations may carry implicit requirements in real briefs; this bounded context rule does not establish intent in all cases. No changes to approval automation.

Focused tests red 6/18, green 18/18. Full suite 1156/1156. Actual default Qwen adapter + engine + ScopeGuard replays: event 6/6 (previously 5/6), maintenance 12/12, persistence 10/12, persistence2 10/11, earlier eight 8/8, owner-approved ten 29/29, owner-approved atomic 19/19 (four exact atoms). Three context errors remain withheld as unclear. Frozen assistant-authored synthetic challenge 11/11 across three briefs, all deterministically resolved without model calls. This is not a new public-source holdout or an independent evaluation. Combined 31 executions / 105 of 108 statements correct, no recorded execution errors or false confirmations against respective labels. Only 48 labels owner-approved; remaining 60 provisional. Old packets are regression data. The synthetic packet was frozen before implementation but shares the targeted grammar and is not evidence of general semantic acceptance. No new browser test or deployment. Manual review only; no isolated subagents.

Frozen fixtures:
- discourse-order-fresh-source.json SHA256 32E8533970F8536511C878F7B41B3E889255C87F0C5382E72E687DF2B070083D
- discourse-order-fresh-proposed.json SHA256 F9368396882181CA87783BE83BBD39D11435374CD194E3EA6F8DCBFF92389CBF
- discourse-order-discourse-measured.json SHA256 E92B816128E2CAFB793AF4F6FD7E5E8A809B0B493C3A5A5F6313BAA3FC582B20
- discourse-order-event-measured.json SHA256 4C1E1868C411C9867B9949E177820949370841E5850600DA07BFDBA245A2045D

Other reports retained under local-data/verification/discourse-order: live-atomic DE806BC1446A1B2B5F1BAA5F640E125A4572AE6B391D1F84EEDA40DD00BBB4A1; live-fresh 1B9D2DB37676B9F321130BC9AC37716EEC7928182B3D4B0CB876A63B86327120; live-maintenance C324FEF7AD1EC3D488A1D83389E6ED9ADF4944277E37F3CDD5B4B8AACD79976C; live-persistence EF82A259F5F5DA336A03907B2351107AE572F48389F1E12384A9A70FC2A8C4BF; live-persistence2 27D7922C54E64E23B1EB8237370EC865FCC0B0A1BE1E6B1C8BD9CF0A9CDF77C3; live-regression 4BD4A615B3481D079A86CE3A9E2B0654A7210334F2B5E440CBDAF852016B7F4B. Replay with run-work-scope-review.cjs discourse|event|maintenance|persistence|persistence2|regression|fresh NEW_OUTPUT_DIR (choose one), and run-owner-approved.cjs NEW_OUTPUT_DIR --atomic. Preserve previous owner-approved bytes. Next: handle ambiguous and nonlocal proposal references safely, evaluate implicit dependency intent, recover remaining historical context, and obtain untouched public-source evaluation. No release gate bypass.

## Nonlocal proposal references and prerequisite duties (2026-12-06)

Base 63be490. Named proposal reference tracking extends across unrelated intervening sentences and paragraphs, preserving candidate evidence and withholding confirmation. Multiple matching names are retained for review. This does not resolve all nonlocal pronouns, and proposals are not retired automatically following subsequent decisions; conservative holds can over-withhold. Explicit prerequisite predicates are recognized for bounded completion/verification frames, not arbitrary dependencies. Three historical-context frames recovered. No automatic approval or production readiness claim.

Focused red 5/16, green 16/16. Full 1172/1172. Actual Qwen adapter, engine and ScopeGuard runs: persistence 12/12, persistence2 11/11, event 6/6, maintenance 12/12, fresh 8/8, regression 29/29, discourse 11/11, atomic 19/19 with four exact atoms. Historical total 108/108, including 48 owner-approved decisions; all others provisional. No historical false confirmations. New frozen public-source packet 3/8, confirmed TP1 FP2 FN3, precision 33.33%, recall 25%. Two provisional false confirmations: incumbent resume behavior and approval-dependent implementation. Three missed mandatory statements. Total 33 brief executions, 111/116 statement matches, no recorded extraction errors. Not accepted as generalization. Source issue-time paraphrases from zxkane/autonomous-dev-team #394 (closed not planned) and waigore/colonizethisv3 #2784 (indexed excerpt, full page unavailable). Labels remain owner-pending, not independent or certified. No tuning on new packet, no browser verification or deployment.

Reproduce with run-work-scope-review.cjs nonlocal NEW_OUTPUT_DIR and the existing seven regression modes; run-owner-approved.cjs NEW_OUTPUT_DIR --atomic. New frozen source SHA256 EC162D0C559778BE1CAAF8EE565870B66AF77BB1443F56EC1BC1A7FDC8C436DD; proposed SHA256 A4ADEEC695095EFE4077B0C8DC3B014557F447EA7E25E8BAC9962CAF4BA542FC. Raw reports preserved below. Manual diff review only. Pre-existing .agents/ and skills-lock.json remain untracked and are excluded. No independent review. Next: distinguish design-only approval prerequisites from implementation obligations, recognize incumbent descriptions and broader named dependency relations.
- nonlocal-reference-persistence-measured.json SHA256 BDEE4267AC3E6529F6F334F3AE6A9F07CD128A9A320440B536C80561BF2819D1
- nonlocal-reference-persistence2-measured.json SHA256 57251DC4D2A4E37D2150FD0E19DB5AB0B66F46838BF69D0C741A53336DBF3791
- nonlocal-reference-event-measured.json SHA256 04ADED1D2F86B453BFDE3C3BF6C218D8DAB0E24BD2A695F49D59D279AB27C624
- nonlocal-reference-maintenance-measured.json SHA256 7D1D8B8DA278A2388AF6DE5AC72078D59A78A51707EAE80A4B2BCF7333ECE6B7
- nonlocal-reference-fresh-measured.json SHA256 9A65987442E9FD4DC79C33E9929E0263ACA5D135539981991026BC15D3896276
- nonlocal-reference-regression-measured.json SHA256 237F9EF4F1FBBDB69E253F362CF605344A81F0AE509B270875A8A186A1EABC79
- nonlocal-reference-discourse-measured.json SHA256 52B55CA09C35BEB21F7F13AC05001773C0160C3F4D026FC8356AB798F2F40976
- nonlocal-reference-nonlocal-measured.json SHA256 6BC694BE1864534BB6070186D9CA761568F25BDAE352018D9F6548B13BF31908
- nonlocal-reference-atomic-measured.json SHA256 9EAE8B90E65086322FCC56EEB057DDDC7C5AF449166B6A605EBFA6FAF5CB6B62

## Design authorization, existing behavior and gated migration duties (2026-12-06)

Base 81975c2. Separate bounded implementation-approval prerequisites from confirmed implementation obligations. Existing reconstruction behavior is context; migration section retention, failure coverage and matching phase/stage output dependencies retain exact source spans. Operational inconsistency coverage no longer triggers the generic scope-conflict downgrade; explicit scope cancellation and contradiction guards remain tested. This is bounded grammar, not general named-dependency inference or permission to implement. No approval automation changes.

Focused initial red 4/16, intermediate 14/16, final 18/18 (two extra safeguards). Full 1190/1190 with no skips. Actual default Qwen adapter + engine + ScopeGuard: prior nonlocal packet 3/8 -> 8/8, all five failures recovered, two false confirmations -> zero. Other historical replays: regression 29/29, persistence 12/12, persistence2 11/11, event 6/6, maintenance 12/12, fresh 8/8, discourse 11/11, atomic 19/19 with four exact atomic spans. Historical total 116/116, including 48 owner-approved decisions; all other labels provisional. New frozen ten-statement packet 2/10 (confirmed TP0 FP0 FN6, precision undefined, recall 0%; unclear TP2 FP8 FN0, context TP0 FP0 FN2). No provisional false confirmations, but all six mandatory duties withheld and both context statements unclear. This is a failed untouched evaluation, not acceptance. Total 35 brief executions, 118/126 statement matches, zero recorded extraction errors. No tuning on new packet. The fresh packet contains issue-time factual paraphrases from adrianhall/cloudflare-toolkit #35 and mattpocock/skills #1060; the latter is a previously used project family. Not complete briefs or independently qualified references. Labels owner-pending. No claim of training isolation.

New source hash 1D9A59AA8F94EF26B511BEB8EE57235191A24B9A2359C8A194C518EA7364AEA1; proposed reference hash 06543119601FAA354D9040B78F51D69B8376B6140205327BEBFE1040F1BA4ABD. Reproduce with run-work-scope-review.cjs design NEW_OUTPUT_DIR and the existing modes; run-owner-approved.cjs NEW_OUTPUT_DIR --atomic. Separate design research and operational approval from implementation authorization. Manual standards/spec review, not independent subagents; no live browser or deployment verification. Preserve existing .agents/ and skills-lock.json (untracked, excluded). Next priority: diagnose model abstention on coherent design/review requirements rather than endlessly adding narrow patterns; qualify broader semantic extraction on independently reviewed unfamiliar samples.
- design-gate-nonlocal-measured.json SHA256 1DC20A640563CF34EE24CF55B596BD5AB0B62449815596F17C394AB537BE2153
- design-gate-design-measured.json SHA256 7317C55D906EE8D7360EDA5235E8F476A8CDF95C417665284323C1B99FB2F728
- design-gate-regression-measured.json SHA256 9CFAED23666463C6FE1899985643F4E3B969782869CC0FBD74029C57905650CC
- design-gate-persistence-measured.json SHA256 3A306B5401148BC72D881B20306E4228B66B2977FAFD78BB88B0C6ACBFAAB793
- design-gate-persistence2-measured.json SHA256 8FDCA4BAAD3CED0CAC146EFBB9DCE37DFEB066DB59B7AC4E5A2C21F0BDCCE283
- design-gate-event-measured.json SHA256 9C7E025BF8D7A27BB1BC0CAC1354603A2D60F584FE1923CC50C74F519D0B5BF3
- design-gate-maintenance-measured.json SHA256 7DDA752FA9C45919CD309631D69FB01752B622617B69050FAB3BCF6F4271E353
- design-gate-fresh-measured.json SHA256 CDEFB6A3614FEF07ADF938BB88FDB1A873A32DFB1F77BA5F009C86E63B4F90EC
- design-gate-discourse-measured.json SHA256 27915D0265281248FAD57C519110AB0AAD5CA1026CD8163A9F4E6A1E658291F7
- design-gate-atomic-measured.json SHA256 B7CB9A48E66A12BE2A6DD1157652F6FDBE8B5875E94D86C9741492E16B45CCA1

## Evidence-constrained semantic verifier experiment (2026-12-06)

Base 235718c. Research only: verification/model-dependencies/evidence-verifier.cjs intercepts the existing classifier request at its fetch adapter seam, using a fixed loopback endpoint and allowlisted local model tags. Existing forced fields, guards, reconciliation and ScopeGuard approval lock remain authoritative. No server/default runtime import or promotion. Structured intent/field/evidence validation checks exact whole-fragment quotation, ID completeness, field membership and intent consistency, rejecting malformed batches to Unclear. A matching quotation and consistent enum pair do not establish semantic entailment; this is not an independent semantic adjudicator. Fail-closed fallback is logged and can lower recall. The comparison uses a common 4096-token context and 1536-token generation budget with model unloading requested, so timings include loading and are not default server latency. The stronger-model variant changes model at the same seam; no external network or private data.

Two frozen packets: earlier public-source-derived design packet (10 statements, already evaluated), and new assistant-authored synthetic challenge (14 statements, frozen before verifier implementation). Both references remain owner-pending; no independent human acceptance, no training isolation claim. The challenge shares the evaluation task and is not public-source or independently authored. Existing approved labels unchanged. All actual inference used source fragments/context only, not reference labels. Final statement status projection is coarse; field accuracy and atomic completeness are not measured.

Initial and retry comparison (matches / 24 including unexecuted memory-blocked cases, false confirmations, blocked cases):
- Qwen3.5 0.8B field-only: 7/24, 0 false confirmations, 0 blocked. Both packets had zero confirmed recall.
- Qwen2.5 3B field-only: 7/24, 4 false confirmations, 1 blocked (7/20 on executed statements).
- Qwen2.5 3B evidence first attempt: 0/24 because all 5 briefs were memory-blocked; no inference performed.
- Qwen2.5 3B evidence retry: 10/24, 1 false confirmation, 2 blocked (10/14 on executed statements). Design packet 3/10, challenge 7/14. Neither subset is a fair head-to-head comparison with completed runs.
- Qwen3.5 0.8B evidence: 9/24, zero false confirmations, 0 blocked; design 2/10, challenge 7/14; confirmed TP2 of 12 obligations (16.67% recall). No candidate qualifies for promotion.

25 brief attempts, 17 actual completed executions, 8 memory admission failures (3B threshold 3000 MiB preserved; 0.8B threshold 1800 MiB). All completed batches passed schema validation, no recorded extraction errors beyond admission failures. ScopeGuard approval lock and exact source spans checked per completed brief. Baseline inference elapsed 5.635-8.286 s; 3B field-only 5.112-6.554 s; 3B evidence 9.280-11.401 s; 0.8B evidence 7.724-9.332 s. These are per-brief adapter timings on this machine, including loading; no throughput or latency acceptance claim.

Trace diagnosis: baseline raw labels were Ignore for every model-dependent fragment across both packets; engine fallback turned omitted fragments into unclear records, including actual historical background. In 3B field-only acceptance-locks, all four model-dependent fragments were labeled Acceptance criteria, yet final adapter records were unclear. The larger model also classified a cost assessment as Budget, and an approval prerequisite as Deadline. Evidence validation did not solve these semantic failures. Next priority: separate intent from field selection and preserve validated background decisions through engine reconciliation; benchmark semantic decisions independently of field admission, with sufficient memory and owner-reviewed held-out references. Do not add narrow sentence patterns to fit these packets.

Focused 11/11 tests (initial missing-module red), full 1201/1201. Reproduce: node verification/model-dependencies/run-semantic-verifier.cjs NEW_OUTPUT_DIR [baseline strong-field strong-evidence small-evidence] (optional selection). No model weights committed. Manual standards and specification review only, no independent subagent review, no live browser or deployment. Prior untracked .agents/ and skills-lock.json preserved. No release gate bypass.
semantic-verifier-initial-measured.json SHA256 B06DEAEAEEB76624A2BD836AE1FC346368E2CD9DC390F7294C63F37D0DEC0A6E
semantic-verifier-retry-measured.json SHA256 3129ED3D43C15F622F2ED8B8BD87C2731E674A514F98EF21C7725E9181779490

## Split semantic intent, blind model check and background reconciliation (2026-12-06)

Base 38613b4. Added an isolated research fetch adapter at the existing classifier seam. Qwen3.5:0.8b predicts intent alone (obligation/provisional/background); Llama3.2:1b independently classifies the same source and context without seeing the first model's predictions or reference labels. Only agreed obligation IDs are sent to a separate field selection call. Disagreement and invalid/incomplete batches remain unclear; field selection cannot override uncertainty. This is a blind cross-model agreement check, not a qualified semantic entailment adjudicator. Both models can agree incorrectly.

Engine analyze(input, semantic, background) has an opt-in exact-whole-sentence background evidence channel. It rejects fabricated, partial, duplicate and overlapping background spans, and preserves accepted background evidence separately rather than converting it into unclassified scope. The experimental adapter only supplies background for agreed, unforced, unattributed clauses that have no overlapping semantic record. Do not pass untrusted client-supplied background into this interface: structural validation alone cannot guarantee semantic correctness. No server/default caller uses the new argument; existing default behavior is preserved by regression tests. Existing hard guards and reconciliation are retained; no runtime promotion, automatic approval or release-gate change.

Focused red missing-module failure then 8/8 green. Full 1209/1209. The field-selection path, disagreement, malformed schema and exact background validation were exercised through mocked inference at the real adapter/engine seam. Actual live benchmark completed all 19 briefs, no recorded extraction errors or rejected batches. Each stage admitted at least 2000 MiB available RAM; minimum recorded pre-brief free memory 3565 MiB. Requests use loopback only, sequential calls and requested unloading. Per-brief adapter elapsed 1-15232 ms including deterministic-only cases and model loading. No latency acceptance claim.

Historical owner-reviewed development: ten-source packet 27/29, atomic packet 16/19, combined 43/48 (89.58%), confirmed TP19 FP0 FN5 (precision 100%, recall 79.17%), all 8 background and 16 unclear statuses correct, 4/4 exact atomic matches. Five approved mandatory statements missed: authorization-study-1, rfc-infrastructure-1, F3, F4, F5. Earlier approved source and decision hashes unchanged; these are not new unfamiliar owner-approved references.

Previously evaluated provisional packets: design 2/10, synthetic challenge 6/14, total 8/24 (33.33%), confirmed TP0 FP0 FN12 (precision undefined, recall 0%), unclear 7/7 and context 1/5. One genuine background span retained. Combined all packets 51/72, zero false confirmations against respective approved/provisional labels. No new holdout accuracy claim. New owner-approved unfamiliar briefs unavailable; public source discovery did not yield a qualified approved reference packet. Do not promote this candidate.

Sixteen model-dependent batches, 32 actual inference calls (16 primary and 16 blind reviewer calls), 41 model-classified fragments: 23 disagreements, 17 agreed provisional, one agreed background, zero agreed obligations. No live field-selection calls; all live confirmed records came from the unchanged deterministic admission path. The experimental field-selection logic is covered by mocked tests only. This proves the architecture seam works but not the semantic classifier. Prior field-only baseline 7/24 and single-model evidence variant 9/24 on the same provisional packets. Further work should qualify a stronger intent classifier and independent reviewer separately, with per-class reference evidence and adequate memory, before attempting integration.

Measured file: fixtures/split-semantic-measured.json SHA256 B490B553D0E70928602C669C6B9BED72875521206E3C29F81DC8E940893DEE96.
Reproduce: node verification/model-dependencies/run-split-semantic.cjs NEW_OUTPUT_DIR
Runner binds original frozen source and approval hashes, checks all output evidence spans and approval lock, records stage answers, disagreement, timing and model digests. Owner label bytes preserved. Manual standards/spec review only, no independent review agents, live browser or deployment. Existing untracked .agents/ and skills-lock.json excluded.

## Independent model qualification and owner-approved ten-statement packet (2026-12-06)

Base 13b50c0. Exact ten source-derived paraphrases and all ten labels were explicitly approved by the owner for development acceptance. Three source families (Sure, Microsoft APM, Keiko) as presented to the owner; no independent source-provenance or complete-original-brief claim, no model training isolation claim. Five confirmed, three unclear, two context. The frozen fixture binds source text and approval together; previous 48 owner-approved decisions are unchanged. This increases the approved reference count to 58, not the number of verified successful classifications.

New research-only qualify-intent.cjs runs four installed models independently with identical three-class prompt, fixed source-only input, schema validation, no answer leakage, pinned packet hash, recorded model digests, and class-confusion scoring. Majority-class baseline 5/10 with five false confirmations. Promotion gate requires at least 95% confirmed precision and recall, zero false confirmations and complete execution; this bounded metric gate does not establish broader application or release acceptance. Blocked/error cases remain incomplete, not successful abstentions. No default runtime import.

Fresh baseline 1209/1209; focused red missing-module then 8/8 green; full suite 1217/1217, no failures or skips. Actual admission benchmark executed 12 case checks (three per candidate). All 12 were blocked prior to model inference, 1116-1124 MiB available; Qwen2.5 3B Instruct, Llama3.2 3B and Phi3 Mini require 3000 MiB, Gemma3 4B requires 4500 MiB (conservative threshold based on installed size). No model inference requests were issued, no actual semantic scores or qualification can be inferred. A subsequent system reading showed 490 MiB free. Do not terminate unrelated user processes or lower thresholds. Need adequate memory and actual complete inference before qualification. Test suite demonstrates runner behavior, including source-only request shape with mocked responses, not semantic accuracy.

Frozen owner reference SHA256 0061F4BEE32C90C26C72BED22B35C65DF8B3D1F64136236776AA798B313508E0.
Measured admission report SHA256 BE59E671B18D979F90E1642AE11C8A9A5C9B5BFD3D3538D182227104274C00BB.
Reproduce: node verification/model-dependencies/qualify-intent.cjs NEW_OUTPUT_DIR
No runtime promotion, independent entailment qualification, deployment or browser verification. Manual standards/spec inspection only. Existing untracked .agents/ and skills-lock.json preserved.

## Live intent qualification retry (2026-12-07)

Base 847c179, frozen ten-statement owner-approved packet unchanged. Two sequential attempts used the committed runner, no threshold reduction. First retry: Qwen2.5 3B completed Sure (3/4, 7276 ms; S4 incorrectly background), two groups blocked; Phi3 Mini completed all three groups (8/10, 80% confirmed precision and recall, one false confirmation A1 and missed obligation A2; 5612/4611/4599 ms); Llama3.2 3B and Gemma3 4B blocked all groups. First retry 4/12 completed, eight blocked; second retry all 12 blocked (1762-1767 MiB). Across both 4/24 completed, 20 blocked, no inference errors on admitted runs. Incomplete candidates cannot qualify, and Phi3 Mini fails the gate. Actual classifier outputs are independent model judgments on the small owner-approved packet, not end-to-end runtime or independent human acceptance. No promotion, no code changes, no process termination.
First retry report SHA256 28B667FFD1A92ACC0A7BA48C7910740CA3E7ED69E0FAB8FC81A4EE9E641CBF71; second retry report SHA256 3C756CF2C5964271E968BF0CCEC3CEBCA43F11BC10B6B669976220365454383B.

## Complete Qwen and Llama qualification packet (2026-12-07)

Base 2338eef. Unchanged frozen ten owner-approved source-derived statements and original qualification prompt, models and thresholds. Third full retry: Qwen Sure 3/4 completed (7140 ms), remaining groups blocked. Targeted retry selected previously missing groups before execution, with bounded 12-second memory recovery checks per group and unchanged runCase admission. Qwen APM 2/3 (6259 ms) and Keiko 3/3 (5607 ms) completed. Combining the third full retry's completed Sure group with targeted APM/Keiko groups (same model digest, no label selection) yields Qwen 8/10, precision 100%, recall 80%, zero false confirmations, fails recall gate. This is cross-run group coverage, not one uninterrupted execution. Llama3.2 3B completed all ten in the targeted run (6450/5663/5529 ms), 100% confirmed precision/recall, zero false confirmations; passes this small packet only. Phi3 Mini prior 8/10, 80% precision/recall, one false confirmation. Gemma3 4B all three targeted groups blocked, maximum observed 4074 MiB, threshold 4500 MiB. Across third full and targeted runs 6/20 model-group attempts completed, 14 blocked, no admitted inference errors. No threshold bypass or process termination. No new owner-approved references, no broader independent qualification, no runtime promotion. Exact raw reports and targeted script retained. Reproduce third run via qualify-intent.cjs NEW_OUTPUT_DIR. For targeted script from repository root use Get-Content verification/model-dependencies/fixtures/owner-intent-ten-targeted-20261207-runner.cjs -Raw | node - with its fixed local output directory absent. Manual report consistency check and regression tests, not browser/deployment verification.
Third retry report SHA256 2FCC2FE91A75E07F4F65BDE3DEBA89C9A01740C3A8CA87247A19054E08805738; targeted report SHA256 42FAE08C382FDB661E34FD074F19C83BB46A3051FC00B8E78397BAA72587B9C5.

## Broad independent intent model qualification (2026-12-07)

Base 7e95c56. Frozen source and owner-approval hashes checked; original qualification prompt, loopback model API and memory thresholds unchanged. Llama3.2 3B and Qwen2.5 3B independently classified all 58 approved references and seven new owner-pending source-derived paraphrases. The four approved atomic fragments were supplied explicitly in their original group, measuring classification rather than automatic segmentation; unapproved D1 is supplied as context but unscored. The fresh packet comes from indexed public issue descriptions/criteria (4evergent #59 and PhotoPrism #5557), not full briefs; labels were frozen before inference, remain provisional, and training isolation is unverified. Llama 47/58, confirmed precision 84.85%, recall 96.55%, five false confirmations; fresh 6/7 with one provisional false confirmation. Qwen 39/58, precision 77.42%, recall 82.76%, seven false confirmations; fresh 4/7. Neither passes the independent reviewer/classifier gate. Gemma3 4B completed 6/7 executed statements across two groups, three statements blocked, one missed obligation, no false confirmations on executed rows. A final Keiko-only attempt was blocked at 4406 MiB (4500 required). No complete Gemma qualification. Main broad run 40/41 groups completed; final retry blocked, total 40/42. No inference errors among completed groups. No runtime promotion or deployment. Reproduce the broad run from repository root: node verification/model-dependencies/run-broad-intent.cjs NEW_OUTPUT_DIR (parent directory must exist). Bounded memory checks and source-only inference; no threshold bypass. Report scores re-derived using committed score function.
Broad report SHA256 F34258BAEE5697DE14ED7C531CEAE7FD279AD936EE3A22FD6F766E28A80A1CDD; Gemma missing-group retry SHA256 D5899C892D658BDD8FFE75F32902BD1A582B5216A9E2208B538A68EF690D8FE8.
