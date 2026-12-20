# Documentation

This page is the index for current project guidance and historical records.

## Release records

- [v1.4.3 HOTFIX candidate](releases/1.4.3-candidate.md) — AniZone ONA/TV catalog matching, AniHQ request identity, and runtime validation.
- [Published v1.4.1 release record](releases/1.4.1-candidate.md) — feedback history and attachments, playback preference, updated Anivexa runtime, and validation record.
- [Published v1.4.0 release record](releases/1.4.0-candidate.md) — progressive episode and server discovery, initial aggregation status, and validation record.
- [Published v1.3.3 release record](releases/1.3.3-candidate.md) — notification filter layout, package review, and deferred Anivexa/Supabase follow-up.
- [Published v1.3.2 release record](releases/1.3.2-candidate.md) — ASS/SSA caption rendering and Windows package validation.
- [Published v1.3.1 release record](releases/1.3.1-candidate.md) — Anivexa runtime refresh, caption-backed MMani support, Windows package evidence, and Supabase migration/bootstrap notes.
- [Published v1.3.0 release record](releases/1.3.0-candidate.md) — avatar refresh, Anivexa runtime update, validation record, and post-release owner confirmation.
- [Published v1.2.0 release record](releases/1.2.0-candidate.md) — notification feedback, refined header search, validation record, and packaged-runtime evidence.
- [Published v1.1.0 release record](releases/1.1.0-candidate.md) — Windows x64 release validation and promotion record.
- [Published v1.0.3 release record](releases/1.0.3-candidate.md) — Windows x64 release validation and promotion record.
- [1.0 release closeout](releases/1.0-checklist.md) — published v1.0.2, completed 1.0 gates, evidence, and known limitations.
- [Original 1.0 roadmap](archive/1.0-roadmap.md) — historical plan, superseded by the completed release workflow.

## Starting new feature work

Start from the latest `dev`, create a focused branch, and open a pull request against `dev`. Choose a SemVer release type only after the feature scope and compatibility impact are clear; see [CONTRIBUTING.md](../CONTRIBUTING.md).

## Archived migration records

- [Migration plan](archive/MIGRATION_PLAN.md) — historical decisions and evidence; the migration itself is complete.
- [Migration progress tracker](archive/MIGRATION_PROGRESS.md) — preserved historical tracker; it is no longer active.

## Product feedback

- [Discord feature and fix backlog](discord-feature-backlog.md) — requests from the project's private testers Discord, with current Electron coverage, relative difficulty, technical notes, and per-item branch guidance.
- [Feedback-to-Issue workflow](feedback-issue-workflow.md) — maintainer review and GitHub Actions procedure for turning a Supabase feedback record into a categorized GitHub issue.
- [GitHub feedback issue requirements](github-feedback-issue-requirements.md) — product requirements transcribed from GitHub feedback issues #9, #10, and #26.

## Notifications

- [Remote notification delivery contract proposal](remote-notification-contract-proposal.md) — static Storage/CDN feed contract, quota estimate, client safeguards, and Supabase setup status for DISC-14.

## Supabase

- [Supabase deployment and project status](supabase-deployment.md) — connected-project audit, aligned migration history, Supabase-backed features, deployment sequence, and remaining bootstrap prerequisites.

## Technical debt

- [Technical debt index](technical-debt/README.md) — deferred issues with evidence and acceptance criteria.

For repository structure, security rules, and local validation commands, see [AGENTS.md](../AGENTS.md). For branch and contribution practices, see [CONTRIBUTING.md](../CONTRIBUTING.md).
