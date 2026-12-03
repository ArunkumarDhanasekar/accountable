# Harness Engineering Standards

## 1. Engineering Principles
- Follow clean code, SOLID, DRY, KISS and YAGNI principles.
- Prioritize correctness, simplicity, maintainability and reliability.
- Reuse existing architecture and patterns.
- Avoid unnecessary complexity, duplication and dependencies.
- Enforce architectural boundaries through automated checks wherever possible.

## 2. Context & Instructions
- Understand requirements before implementation.
- Inspect existing code, documentation and project structure.
- Follow project rules, agent instructions and established conventions.
- Keep instructions clear, concise and easy to discover.
- Maintain documentation as the source of truth.
- Avoid assumptions; ask when requirements are unclear.

## 3. AI Agent Execution
- Define the task scope, expected outcome and acceptance criteria.
- Give agents only the tools and permissions required.
- Prefer isolated and reversible changes.
- Avoid modifying unrelated files or functionality.
- Require approval for destructive or high-impact operations.
- Treat AI-generated code as unverified until validated.

## 4. Architecture & Code Quality
- Maintain clear separation of concerns.
- Follow modular design and single responsibility.
- Keep implementations readable, reusable and testable.
- Enforce dependency rules and architectural constraints.
- Avoid hardcoded values, dead code and unnecessary abstractions.
- Keep changes small and focused.

## 5. Automated Verification
- Validate changes using tests, linters and static analysis.
- Run relevant checks after every meaningful change.
- Verify acceptance criteria before declaring completion.
- Use automated checks to enforce coding and security standards.
- Never bypass failing checks without justification.
- Never report unverified results as successful.

## 6. Security & Permissions
- Never hardcode or commit secrets and credentials.
- Follow least-privilege access.
- Validate inputs and handle sensitive data securely.
- Use Gitleaks or equivalent secret scanning tools.
- Review dependencies for security risks.
- Keep destructive actions and production access restricted.

## 7. Feedback & Observability
- Capture errors, test results and execution logs.
- Make agent actions and changes traceable.
- Provide actionable error messages for self-correction.
- Feed recurring failures and review feedback into project rules and tools.
- Fix root causes instead of repeatedly applying workarounds.

## 8. Human Oversight
- Require human review for critical changes.
- Review architecture, security and business logic.
- Keep humans accountable for approvals and releases.
- Escalate ambiguous, risky or unexpected situations.
- Do not trust AI output without appropriate evidence.

## 9. Definition of Done
A task is complete only when:
- Requirements and acceptance criteria are satisfied.
- Changes follow project standards.
- Automated checks and relevant tests pass.
- Security checks are completed.
- No unintended changes or unresolved critical issues remain.
- Documentation is updated where necessary.
- Results, modified files and known limitations are reported accurately.