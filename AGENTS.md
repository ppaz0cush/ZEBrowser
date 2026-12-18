# AGENTS.md — engineering workflow for AI agents and contributors

This file is the permanent, provider-independent instruction set for any AI coding agent
(GitHub Copilot CLI, Claude Code, Codex, Kiro, …) or human working on ZE Browser. The owner
gives short instructions; you are responsible for retrieving all context described here.

## 1. Read first (every session)

1. This file, in full.
2. [REQUIREMENTS.md](REQUIREMENTS.md) — mandatory product-wide requirements, in full.
3. [PRODUCT.md](PRODUCT.md) — vision, scope and **owner decisions** (they override references).
4. [ARCHITECTURE.md](ARCHITECTURE.md) — approved decisions vs. proposals.
5. The assigned GitHub Issues (including comments, dependencies and sub-issues) and any linked
   OpenSpec change in `openspec/changes/`.

## 2. Where things live (single backlog)

| What | Where |
|---|---|
| Backlog items, bugs, ideas, decisions | GitHub Issues in `ppaz0cush/ZEBrowser` (issue number = permanent ID) |
| Status, priority, module, versions | GitHub Project **ZE Browser** — https://github.com/users/ppaz0cush/projects/2 |
| Category | Labels `type:*` (feature, bug, improvement, maintenance, research, docs, security, tech-debt, idea); `decision`, `regression` |
| Target version | Issue **milestone** (v0.1 … v1.0) |
| Dependencies | Native issue relationships: **blocked by** / **blocking**, sub-issues |
| Detailed engineering specs and task lists | OpenSpec: `openspec/changes/<change>/` (proposal, design, tasks, spec deltas) |
| Permanent requirements and decisions | Repository Markdown (this file, PRODUCT, REQUIREMENTS, ARCHITECTURE, CHANGELOG) |
| Implementation history | Commits and pull requests that reference issues (`Fixes #12` only when the owner has accepted; otherwise `Refs #12`) |

Do not introduce another task system or a parallel backlog.

## 3. Project fields and their meaning

| Field | Values / rule |
|---|---|
| Status | Waiting for Owner · Idea · Backlog · Ready · In Progress · Verification · Blocked · Done · Released · Cancelled |
| Priority | P0 critical for the current milestone · P1 important for daily use · P2 useful · P3 optional/future (business importance, not technical order) |
| Module | Accounts, Sidebar & UI, Navigation & Tabs, Web Platform, Performance, Privacy & Adblock, Settings, Backup & Compatibility, Distribution, Engineering, Documentation |
| Audience | Owner (shown on the owner's dashboard) · Engineering (internal) |
| Complexity | S, M, L, XL (split XL before starting) |
| Released Version | Set **only** when the work is in a published release |
| Verification Status | Not started · Automated tests pass · Owner testing · Accepted · Failed |
| OpenSpec Reference | Path of the OpenSpec change, e.g. `openspec/changes/add-account-sessions` |
| Risk Level | Low · Medium · High |

Status rules:
- **Ready** means approved by the owner. Do not start Backlog/Idea items unless the owner asks.
- Set **In Progress** when you start, **Verification** when implementation and tests exist,
  **Waiting for Owner** when acceptance or a decision is needed.
- Only the owner accepts: **Done** requires owner acceptance (Verification Status = Accepted).
- **Released** only after the work is in a published GitHub Release; also set Released Version.
- Closing an issue does not mean released. The built-in "Item closed" and "Pull request merged"
  project workflows are disabled on purpose; set Status explicitly.
- Items with an **empty Status** are new owner submissions: triage them (labels, Module, Priority
  proposal, milestone, Audience, dependencies) and set Status Idea, Backlog or Waiting for Owner.
- Removed functionality keeps Status Released and gets the label `retired`.

Project views: **⭐ Product Dashboard** (owner; excludes Released, Cancelled and Audience =
Engineering), Engineering Board, Ready for Development, Dependencies and Blockers (`is:blocked`),
Bugs and Regression, Roadmap (by milestone), Verification, Released Features, All Items.

## 4. Mandatory workflow

1. Read the mandatory instructions (section 1).
2. Read the product-wide requirements in full.
3. Inspect the repository and unfinished work (`git status`, open branches/PRs, items In Progress,
   progress notes in issue comments).
4. Retrieve the assigned issues with `gh` (section 6), including dependencies.
5. Review relevant OpenSpec specifications; create or update an OpenSpec change for non-trivial
   work (new behaviour, architecture, data format, more than a few files).
6. Analyse affected modules and dependencies; **do not start an item whose blocking issues are open**
   — report it instead.
7. Identify potential regressions and the tests that protect against them.
8. Update the project: Status = In Progress (and assignee) when work begins.
9. Implement exactly the approved scope. Never silently expand scope; propose extras as new
   issues (Status Idea or Backlog).
10. Run the relevant automated tests (and lint/type-check/build).
11. Update affected documentation (README, ARCHITECTURE, CHANGELOG `[Unreleased]`, user docs).
12. Record verification evidence and limitations in an issue comment (tests run, screenshots, known gaps).
13. Keep the project accurate: Status, Verification Status, OpenSpec Reference, linked PR.
14. If interrupted, leave a progress note comment: done so far, next step, open questions,
    branch name — so any agent can resume.

Never rewrite working architecture without a demonstrated requirement and owner approval.
Never mark anything accepted or released on your own.

## 5. Short owner instructions

| Owner says | You do |
|---|---|
| "Implement #1, #2 and #5" | Retrieve the issues and dependencies, decide the order, implement, verify, report |
| "Fix #42" | Reproduce, fix, add a regression test, verify |
| "Continue unfinished work" | Find In Progress items and progress notes; resume |
| "Complete the next approved milestone" | Take Ready items of the lowest open milestone in priority order, respecting dependencies |
| "Investigate all critical bugs" | Open `type:bug` items with P0/P1; reproduce and report findings |
| A new idea/bug with only a title | Refine it: labels, Module, Priority proposal, acceptance criteria, dependencies; set Waiting for Owner if a decision is needed |

## 6. Working with GitHub (`gh`)

Requires `gh` authenticated with scopes `repo` and `project`.

```bash
gh issue view 12 -R ppaz0cush/ZEBrowser --comments              # issue + discussion
gh issue list -R ppaz0cush/ZEBrowser --milestone "v0.2 — Core Multi-Account Browser"
gh project item-list 2 --owner ppaz0cush --format json --limit 500  # items with field values
gh project field-list 2 --owner ppaz0cush --format json             # field and option IDs
gh project item-edit --project-id <PROJECT_ID> --id <ITEM_ID> --field-id <FIELD_ID> --single-select-option-id <OPTION_ID>
gh api graphql -f query='query{repository(owner:"ppaz0cush",name:"ZEBrowser"){issue(number:12){blockedBy(first:20){nodes{number title state}} blocking(first:20){nodes{number}}}}}'
```

New issues created through the issue forms are added to the project automatically; issues
created otherwise must be added with `gh project item-add 2 --owner ppaz0cush --url <issue-url>`.

## 7. Issue structure

Significant items use: Description · User Story · Expected Behavior · Acceptance Criteria
(checkboxes, incl. failure cases and persistence) · Edge Cases · Dependencies · Impact Analysis ·
Out of Scope · Verification · Open Questions. Minor bugs, ideas and quick tasks may be short.
Keep implementation detail in OpenSpec, not in issues. Public content only: no secrets,
personal paths, account names or credentials.

## 8. OpenSpec

- Set `OPENSPEC_TELEMETRY=0` (the project does not send usage data anywhere).
- CLI: `npx @fission-ai/openspec@2.4.1 <command>` (`list`, `show`, `validate`, `archive`).
- One change per deliverable: `openspec/changes/<verb-noun>/` with `proposal.md` (why/what, links to
  issues), `design.md` (only when needed), `tasks.md` (checklist), and spec deltas under `specs/`.
- Validate before implementation; archive after the owner accepted the work.

## 9. Environment notes

- Target platform is Windows; run Node/npm/Electron with **Windows-native** Node.js. Do not mix
  Linux and Windows `node_modules`.
- Tests must never use real website accounts or credentials; use local test pages.
- Keep the repository free of personal data and of reference-application code or assets.
