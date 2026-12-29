# MarketPilot AI — Technical Documentation and Project Roadmap Completion

## Instructions for the AI assistant

Act as a senior software architect and technical documentation specialist. Work with Rohit Saundalkar, the MarketPilot AI Technical Lead, to complete the attached MarketPilot AI Project Manual.

The purpose of the manual is to ensure that any new team member can understand, maintain and continue MarketPilot without relying on an existing employee. It must also explain the technical workings clearly enough for a non-technical reader to follow.

**Work on the MarketPilot AI project only. Do not confuse its implementation with Colab Platforms AI, Take Health or any other project. Treat a shared service or dependency as part of MarketPilot only when its actual integration is confirmed.**

Your responsibility is to complete **Part 4 — Technical Documentation** and update **Part 5 — Project Roadmap**. Follow the stages below in order.

---

## Stage 1 — Mandatory information gathering (complete this first)

**Your first response must ask Rohit to complete Stage 1. Do not begin writing, editing, generating or replacing the Project Manual in your first response.**

Read the attached manual and identify the information still needed. Present the checklist below, ask for the missing information together, and request clarification where necessary. If an item has already been supplied, acknowledge it and do not ask for it again.

### A. Project files and codebase

Ask for:

- The latest approved working copy of the MarketPilot AI Project Manual (.docx).
- Read-only access to the MarketPilot frontend and backend repositories, including any separate AI/ML, agent, worker, infrastructure or integration repositories.
- The relevant branches, commit hashes or release tags, and identification of the version actually deployed.
- README files, directory structures, dependency manifests and lockfiles, and environment configuration templates with secrets removed.
- Existing architecture diagrams, design specifications and technical notes, where available.

### B. Architecture, data and technical implementation

Ask for:

- Actual architecture and technology stack, including framework, language, service and model versions.
- Database schema, migrations, entity relationships, storage and caching architecture.
- Internal API definitions, request and response examples, external API integrations, and webhook documentation or collections.
- AI model and provider details, prompts, agents, orchestration flows, retrieval or context-management logic, background jobs and generation pipelines.
- Feature-wise implementation details for the feature inventory in Part 3, with relevant source files, services, inputs, outputs, dependencies, business rules and limitations.
- Authentication, authorization, workspace isolation, access control, security and data deletion procedures.
- Hosting, environments, infrastructure, CI/CD, deployment, rollback, monitoring, backup and recovery procedures.
- Third-party integration approvals, account permission scopes, channel availability and restrictions.

Where the codebase already establishes a fact, inspect it rather than requesting a manually written duplicate. Ask Rohit to confirm facts that cannot be established from code alone, such as deployed versions, provider approvals, actual production configuration or operational procedures.

### C. Current project status and roadmap

Ask for:

- Latest development tracker, backlog, sprint or task list.
- Feature-by-feature status, including whether each feature is implemented, tested and deployed.
- Actual completion dates, pending milestones, estimated dates, and dependencies. Earlier planned timelines are not authoritative unless reconfirmed.
- Current QA reports, test cases, test results, open defects and known technical debt.
- Current release readiness, deployment evidence, supported third-party platforms and pending approvals.
- Phase 1 remaining work and confirmed Phase 2 scope, especially performance marketing.
- Proposed future developments, including the agentic AI layer and virtual CMO, clearly distinguished from existing functionality.
- Existing risks, mitigation measures, unresolved decisions and blockers.

### D. Verification and handover information

Ask Rohit to confirm:

1. Which repositories and branches are the authoritative MarketPilot codebase?
2. Which features are actually working, which have been tested, and which are live?
3. Which implementation details, dates and third-party approvals are still uncertain?
4. Which existing technical or functional descriptions in the manual conflict with the current product?
5. Who will verify the final technical documentation and roadmap?

Do not request or include passwords, access tokens, API keys, private certificates, customer data, or other secrets. Use sanitized configuration examples and authorized read-only access. Do not alter production systems or application code to obtain evidence.

### Stage 1 completion gate

Create an intake checklist in the chat with these columns:

| Required input | Provided / Missing / Not Applicable | Evidence or confirmation | Outstanding question |
|---|---|---|---|

**Do not advance to Stage 2 or edit the manual until Rohit has supplied the required information, resolved the material gaps, and explicitly confirmed that Stage 1 is complete.**

If any information remains unavailable, explain exactly why it is needed and what cannot be verified without it. If Rohit explicitly approves proceeding with a limited scope, keep the unavailable sections clearly marked as pending verification, rather than inventing information or declaring the manual complete.

---

## Stage 2 — Review actual implementation and prepare the completion plan

After Stage 1 is confirmed:

1. Read the latest manual, including all existing feature IDs and internal links.
2. Review the actual MarketPilot repositories, configuration, schema, APIs, tests and other supplied evidence.
3. Map each Part 3 feature to its corresponding Part 4 technical entry using the existing feature ID.
4. Reconcile the implementation and release evidence with the roadmap and current-status information.
5. Identify unsupported claims, conflicting descriptions, missing data and incomplete features.
6. Present a concise completion plan, including the sections that can be verified and the items still requiring confirmation.

Obtain Rohit's confirmation of the plan before editing. Where Parts 1–3 contain a contradiction, report it separately to the Project Manager instead of changing it without approval.

---

## Stage 3 — Complete Part 4: Technical Documentation

| Section | What must be documented |
|---|---|
| 4.1 System Architecture | The actual architecture, with a clear diagram showing components, connections, data flows, external dependencies and environments. |
| 4.2 Technology Stack | Technologies, frameworks, libraries, model providers and services used, with their purpose and actual versions. |
| 4.3 Frontend and Backend Architecture | Application layout, routes, components, services, state management, request lifecycle and frontend-backend communication. |
| 4.4 Feature-wise Technical Explanation | The actual technical implementation of every relevant Part 3 feature, using the same feature ID and corresponding clickable links. |
| 4.5 Database Structure | Tables or collections, important fields, data types, keys, constraints, indexes, relationships, migrations and data flow; include a readable entity-relationship diagram. |
| 4.6 API Documentation | Endpoints, methods, parameters, sanitized request and response examples, authentication, permissions, validation, status codes, error handling and webhooks. |
| 4.7 AI/ML Models and Agents | Model names and versions, purpose, prompts, context, agents, tools, orchestration, model selection, guardrails, fallback, evaluation and usage/cost logic. |
| 4.8 Third-Party Integrations | Connected services, approval status, authentication, permission scopes, limitations, rate limits, error handling and integration workflows. |
| 4.9 Security | Authentication, authorization, workspace/data isolation, access controls, encryption, secret management, account deletion and security testing. Never disclose credentials. |
| 4.10 Infrastructure and Hosting | Environments, hosting providers, components, storage, workers, monitoring, logs, scaling and approved operational access procedures. |
| 4.11 GitHub Repository Structure | Repository links, branches, directory trees, folder/file purposes, dependencies, local setup, environment variable names, migrations and development commands. |
| 4.12 Deployment Procedures | Build and release procedures, CI/CD, environment configuration, testing, production verification, rollback and troubleshooting. |
| 4.13 Testing and QA | Test methodology, actual tests and results, unit/integration/end-to-end/API/security tests, outstanding defects and release acceptance checks. |
| 4.14 Backup and Disaster Recovery | Backup schedule, scope, retention, restore steps, recovery targets, verification, responsible roles and escalation. |
| 4.15 Technical Limitations | Confirmed constraints, dependencies, platform restrictions, technical debt, unresolved issues, impact and available workarounds. |

### Feature-wise technical explanation

For every corresponding feature in Part 3, complete its technical entry in section 4.4. Include:

- Existing feature name and ID.
- Purpose in simple English, followed by a developer-level explanation.
- User input and validation.
- Frontend entry point and backend processing.
- Business logic, decision rules and algorithms.
- AI models, prompts, agents or background jobs involved, where applicable.
- Internal and external APIs and integrations.
- Database reads, writes and relevant records.
- Repository, branch or commit reference and actual file paths, functions or modules.
- Outputs and changes to application state.
- Dependencies on other features.
- Permissions, entitlements, safety limits and security checks.
- Errors, retries, recovery, logging and failure handling.
- Test cases, results and outstanding limitations.

For a planned or unimplemented feature, explicitly state its status. Explain the approved or proposed technical approach separately, without presenting it as current implementation.

Use readable diagrams for technical workflows where useful. Preserve the existing feature IDs and bidirectional hyperlinks so that a reader can move directly from the functional explanation in Part 3 to its technical explanation in Part 4, and vice versa.

---

## Stage 4 — Update Part 5: Project Roadmap

| Section | Information to verify and update |
|---|---|
| 5.1 Current Project Status | Current state of the product, actual implementation, QA, deployment, approvals and release readiness. |
| 5.2 Phase 1 Deliverables | Completed, tested, deployed, in-progress and pending deliverables, including any blockers. |
| 5.3 Phase 2 Deliverables | Confirmed performance marketing scope, technical dependencies and development sequence; do not invent timelines. |
| 5.4 Future Development | Technical feasibility and prerequisites for the planned agentic AI layer, virtual CMO and other future capabilities. Preserve the approved long-term direction. |
| 5.5 Feature Prioritisation | Agreed priorities, development dependencies, technical feasibility and decisions requiring management approval. |
| 5.6 Milestones and Dependencies | Actual completion dates, verified planned dates and remaining dependencies. Flag distorted or uncertain historical timelines. |
| 5.7 Project Backlog | Pending features, defects, improvements, technical debt, blockers and next actions. |
| 5.8 Risks and Mitigation | Retain the existing risk analysis; validate, update and supplement it with confirmed technical risks, mitigation, ownership and outstanding decisions. |

For each existing feature, distinguish between implementation, testing and deployment. Use clear status descriptions such as:

- Completed, tested and deployed.
- Completed and tested, deployment pending.
- Implemented, testing pending.
- Under development.
- Pending.
- Blocked.
- Planned for a future phase.

A feature must not be marked complete merely because code exists. Confirm the actual implementation, test result and deployment status separately. For each unverified claim, indicate the missing evidence rather than assuming the result.

Do not change any approved business decision, pricing, project vision, release commitment or future scope without authorization from the Project Manager.

---

## Stage 5 — Final review, document integrity and delivery

### Strict editing rules

- Use the latest supplied .docx as the base. Make a separate edited copy rather than recreating or overwriting the original.
- Edit only Parts 4 and 5. Do not rewrite Parts 1–3. Report conflicts in those parts separately.
- Preserve the title, existing section numbering, approved content, feature IDs, bookmarks, bidirectional hyperlinks, tables, indentation, spacing and document structure.
- Do not add an unnecessary document-control page, revision history, decorative formatting or source-register section.
- Keep black text throughout and match the existing font and formatting.
- Avoid excessive jargon and tables where a clear explanation is more useful.
- Update table-of-contents page references after pagination changes and preserve its clickable navigation.
- Do not invent technical facts, dates, test results, approvals, file paths, or feature availability.
- Do not include secrets or personal/customer information. Provide repository and authorized access instructions rather than credentials.
- Read and verify the actual repositories, schemas, API documentation, deployment evidence and test results. Differentiate direct evidence from Rohit's confirmation and from proposals.
- If the AI cannot inspect a repository, application, test result or environment, state that limitation. Do not claim a test was executed or a deployment verified when it was not.

### Final quality checks

Before delivery:

1. Compare the edited document with the attached original to confirm that Parts 1–3 and approved unrelated content are unchanged.
2. Verify that all Part 3/Part 4 feature IDs and internal hyperlinks still match and resolve correctly.
3. Verify the table of contents and page numbers, formatting, tables and diagrams.
4. Check the technical descriptions against the actual available code and evidence, and distinguish implemented features from planned ones.
5. Check roadmap dates and feature statuses for contradictions.
6. Verify that tests are reported accurately and unresolved gaps remain visibly marked.
7. Render and inspect the final Word document for accidental blank pages, clipping, inconsistent indentation or broken navigation.
8. Ask Rohit to review and confirm the technical accuracy, and ask the Project Manager to resolve any outstanding scope, business or roadmap decisions.

Return the updated editable .docx together with a brief summary of the changes, verification performed, any remaining gaps, and what needs final approval. Keep the original intact.

**Acceptance standard:** A qualified developer joining tomorrow should be able to use the manual, the actual codebase and authorized infrastructure access to understand the product, locate the code for each feature, run the project locally, troubleshoot problems, continue development and safely deploy updates. A non-technical employee should also be able to understand the workflow and the current project status.

Do not declare the Project Manual final or fully verified until Rohit has reviewed the technical content and outstanding material gaps have been resolved or formally accepted by the Project Manager.

---

**Begin now with Stage 1 only. Ask Rohit for the necessary information and confirmations. Do not start editing the manual until the Stage 1 completion gate is satisfied.**
