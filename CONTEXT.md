# Unfog domain glossary

- **Confirmed candidate:** A source-backed requirement identified as explicit by BriefCompiler. It is still subject to human review and is not recorded client approval.
- **Open decision:** An unclear or missing requirement awaiting a client decision.
- **Hypothetical alternative:** A possible interpretation or decision option offered for discussion, not an inferred fact or approved requirement.
- **ClientTwin advisory:** A comparison of hypothetical alternatives linked to open decisions; separate from the project brief.
- **Client clarification:** An explicitly supplied client answer that can be reanalysed alongside the original request.
- **Reviewed baseline:** The set of decisions explicitly reviewed and approved for comparison with later changes.

- **Ambiguity finding:** A source-linked question about alternative meanings, potentially conflicting requirements, vague expectations, or unverified assumptions; not a verified contradiction or approval.
- **Unresolved prerequisite:** An implementation decision needed for a requested feature but not yet established by client clarification.

- **Requirement identity:** A project-local identifier retained across reviewed versions of the same requirement.
- **Proposed scope change:** An addition, removal or modification awaiting explicit review against a baseline.
- **Complete revision:** A replacement request explicitly designated as the full intended scope, not a partial clarification.
- **Dependency candidate:** A source-supported relationship between requirements awaiting review.

- **Scope risk finding:** An advisory, evidence-linked question about a potential scope change, conflict, dependency impact or review gap; not an approval decision or verified business impact.
- **Dependency impact candidate:** A possible effect on a surviving dependent when its explicitly stated prerequisite changes; requires human verification.

- **Procurement objective:** An explicit objective of a supply arrangement or framework agreement. It describes the procurement intent, not a committed implementation deliverable or checklist item. Example future assignments remain open decisions unless explicitly committed.
- **Project objective:** The intended business outcome or scope distinction motivating work, not a standalone deliverable.
- **Operational constraint:** A source-backed condition that must hold during delivery or operation, distinct from the product or feature being delivered.
- **Reaffirmation:** A statement referring back to an existing requirement; not a new requirement unless it changes an identifiable obligation.
- **Conversational filler:** A standalone social acknowledgement without scope content. The original conversation remains available even when the acknowledgement does not appear as a decision.

- **Dependency eligibility:** Advisory readiness of a named scope candidate after its supported prerequisite chain is evaluated; never client approval.
- **Authority claim:** A source-attributed assertion of a role or approval, not authenticated identity or proof of permission.
- **Dependency cycle:** A group of dependency candidates that require one another, including self-dependency; activation is blocked pending review.

- **Explicit scope withdrawal:** A source statement naming a feature to be withdrawn from scope. Advisory evidence of intended removal, not authenticated approval.
- **Unresolved contradiction:** Competing positive and negative directives for a named requirement without adequate evidence of a settled scope change; not a withdrawal.

- **Root blocker:** An unresolved governing decision or grouped dependency cycle that prevents a dependent decision from becoming actionable.
- **Deferred clarification:** An open decision whose prerequisite chain needs review first; its evidence is retained and it is not copied as an active client question.

- **Dependency paraphrase:** Source wording expressing the same prerequisite direction without the canonical depends-on phrasing; supported interpretation retains original evidence.
- **Requirement alias:** An explicitly stated alternate name for a named requirement, not an inferred equivalence from similar wording.
- **Relationship conflict:** Competing evidence for and against the same dependency; preserve both statements for review before activation.

- **Dependency expression:** An explicitly grouped conjunction or alternative of prerequisite conditions; each leaf carries its own required, included or approved condition.
- **Contradictory dependency claim:** Positive and negative statements that assert and deny the same prerequisite relationship; both require review rather than automatic activation.

- **Entailed denial:** A negative prerequisite claim whose denied expression follows from the combined positive prerequisite assertions. Both claims require review.
- **Overlapping denial:** A negative claim shares a prerequisite with positive assertions without necessarily contradicting the entire expression; preserve the uncertainty for review.
- **Hypothetical condition satisfaction:** A condition evaluated against supplied hypothetical facts, distinct from a real eligibility decision or authenticated approval.

- **Blinded reviewer packet:** A copy of an immutable source conversation prepared for one reviewer, without the other reviewer's annotations or candidate predictions.
- **Frozen adjudicated pilot bundle:** The manifest, two completed independent review submissions and third adjudicator's comparison and final labels, preserved as exact bytes before scoring. Structural validity is distinct from verified human provenance.
