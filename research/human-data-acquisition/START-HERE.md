# Unfog — human data acquisition handoff

Status: no contributors contacted, no submissions received, no human gold. This is a distribution package, not a dataset or model release. It includes unchanged v0.30 annotation software. No client text or personal details included.

## First action
Ask a trusted faculty mentor to coordinate voluntary participation by adult project owners and reviewers. Use the drafts in OUTREACH.md. The coordinator should keep identities, permissions and records privately, and assign opaque IDs. No confidential, identifiable, restricted or AI-generated source material. No direct collection of contact information in the review packets. Participation is optional and contributors may withdraw before the dataset is frozen; explain future retention and any limits on removal before obtaining permission.

## Pilot
Collect 5–10 authentic complete briefs with explicit permission for annotation and model research/training/evaluation. Use a development-only pilot, never the final acceptance partition. Assign two independent reviewers and a third adjudicator per case; reviewers must not be the source author or see model outputs or each other's annotations. Use `verification/v030/source-collection-form.md`. The empty `sources-template.json` is a template, not evidence.

The pilot command below uses the existing intake library with a smaller minimum ONLY for development. From the package root, after sources.json contains genuine approved development briefs:

```sh
node -e "const fs=require('node:fs'), c=require('./verification/v030/reviewer-core.cjs'), r=require('./verification/v020/review-intake.cjs'); const m=c.validateSourceBatch(JSON.parse(fs.readFileSync(process.argv[1],'utf8'))); if(m.cases.some(x=>x.split==='acceptance'))throw Error('Pilot is development only'); console.log(JSON.stringify(r.prepare(m,{min:1}),null,2))" sources.json > review-blank.json
```

Reviewers independently open `verification/v030/reviewer.html`, import a copy of review-blank.json and export completed reviews. The coordinator creates a pilot adjudication packet and assembles the reviewed pilot using the same library (with `min:1` only for this pilot):

```sh
node -e "const fs=require('node:fs'),r=require('./verification/v020/review-intake.cjs'); const read=f=>JSON.parse(fs.readFileSync(f,'utf8')); const [m,a,b]=process.argv.slice(1).map(read); console.log(JSON.stringify(r.adjudicatorPacket(m,a,b,{min:1}),null,2))" sources.json reviewA.json reviewB.json > adjudication-blank.json
node -e "const fs=require('node:fs'),r=require('./verification/v020/review-intake.cjs'); const read=f=>JSON.parse(fs.readFileSync(f,'utf8')); const [m,a,b,c]=process.argv.slice(1).map(read); console.log(JSON.stringify(r.assemble(m,a,b,c,{min:1}),null,2))" sources.json reviewA.json reviewB.json adjudicated.json > pilot-gold.json
```

Do not count pilot cases as final independent acceptance evidence. Inspect disagreements and refine the reviewer guide before expanding collection.

## Scale and release
Suggested initial planning allocation: 100 training, 30 validation, 100 acceptance briefs (230 total, adjust development size to coverage and learning curves; never reduce 100 acceptance). Each needs two independent reviews and one adjudication: 690 review assignments at the proposed allocation. Related project versions remain in one split; keep acceptance blind and frozen. Use the existing full workflow in `verification/v030/README.md`. Keep acceptance examples and gold out of training environments. A human coordinator must verify permission, independent authorship, actual reviewer independence, and completeness. Machine checks alone cannot establish these facts.

Do not train an approval model until genuine contextual labels exist. Compare a simple baseline and a context-aware model on separated families; release requires >=95% confirmed precision and recall, zero forbidden confirmations, zero inference errors and independent full-brief semantic validation. ScopeGuard remains locked.

`SOURCE-SCREEN.md` lists external source leads and exclusions, not collected briefs. `collection-ledger.csv` is intentionally empty, for opaque IDs only. Native Windows opening of the reviewer has not been newly tested.
