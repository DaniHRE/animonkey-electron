# Feedback Issues Execution Plan

This plan covers the nine approved feedback issues created on December 18, 2026. Implement each issue independently on a local branch based on `dev`, validate it, and keep it available for review. Do not push, open a pull request, merge, or promote to `main` without separate authorization.

## Prioritization

| Order | Issue                                                                                                                                         | Priority | Rationale and dependency                                                                                                                                                                     |
| ----- | --------------------------------------------------------------------------------------------------------------------------------------------- | -------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1     | [#37 Preserve Brazilian Portuguese audio and ASS subtitles when switching providers](https://github.com/DaniHRE/animonkey-electron/issues/37) | P0       | Playback regression affecting language preferences and subtitle reliability; child issue of #22. Inspect provider-switch behavior and the existing audio/subtitle selection contracts first. |
| 2     | [#34 Run player shortcuts when the video surface is not focused](https://github.com/DaniHRE/animonkey-electron/issues/34)                     | P1       | Establish reliable, safe shortcut dispatch while preserving editable controls and reserved shortcuts. This is a foundation for configurable bindings in #29.                                 |
| 3     | [#29 Add customizable keyboard shortcuts for player controls](https://github.com/DaniHRE/animonkey-electron/issues/29)                        | P1       | Build on the shortcut dispatch and conflict handling established in #34; persist user bindings using existing preference conventions.                                                        |
| 4     | [#30 Provide an elevated feedback submission limit for trusted admin accounts](https://github.com/DaniHRE/animonkey-electron/issues/30)       | P1       | Check a database-only `admin` role by account ID; ordinary users get five submissions per rolling 24 hours. Never trust renderer-provided roles.                                             |
| 5     | [#32 Raise the feedback image upload limit to 2 MB](https://github.com/DaniHRE/animonkey-electron/issues/32)                                  | P2       | Update client, IPC/API boundaries, storage and server limits together; inspect payload constraints and retention before raising the cap.                                                     |
| 6     | [#31 Allow pasting images into feedback submissions](https://github.com/DaniHRE/animonkey-electron/issues/31)                                 | P2       | Reuse the existing attachment validation, preview, consent and size flow. Coordinate with #32 if that limit change has not shipped.                                                          |
| 7     | [#33 Allow users to edit the category of their feedback](https://github.com/DaniHRE/animonkey-electron/issues/33)                             | P2       | Align category editing with existing edit permissions and the server-side review/implementation lock.                                                                                        |
| 8     | [#35 Return to the previous route when the Settings shortcut is pressed again](https://github.com/DaniHRE/animonkey-electron/issues/35)       | P3       | Preserve hash-based route, history and query state; verify keyboard behavior on Windows/Linux and macOS conventions.                                                                         |
| 9     | [#36 Reorder sidebar items with drag and drop](https://github.com/DaniHRE/animonkey-electron/issues/36)                                       | P3       | Replace the Navigation arrangement page with persistent sidebar ordering, keep Home and Explore pinned, and provide a keyboard-operable alternative.                                         |

## Execution workflow

For every issue:

1. Refresh `dev`, inspect the working tree, and create one focused local branch for the issue.
2. Read the issue and inspect the owning code, contracts, existing tests, and relevant documentation before editing.
3. Confirm the issue's acceptance criteria and any dependency listed above. For #30, do not implement until the trusted-account policy is concrete and enforceable server-side.
4. Implement only that issue. Add or update focused tests where applicable, and update English technical documentation when contracts or behavior change.
5. Run the applicable checks from `AGENTS.md`; for authentication, security, player, packaging, or native changes, include the relevant runtime validation when available.
6. Review the full diff, `git diff --check`, and working-tree status. Make a focused local commit for the issue and leave the branch available for review.
7. Before starting the next issue, confirm the prior branch is clean and its validation results are recorded. Keep each issue isolated; do not silently combine adjacent feedback into one branch.

## Completion criteria

- All nine issues have an implementation branch and a focused local commit, or a documented blocker with the required decision clearly stated.
- Each issue's behavior and regression coverage are verified at the level appropriate to its risk.
- No issue branch is pushed, proposed as a pull request, merged into `dev`, or promoted to `main` without explicit authorization for that action.
- Report each branch, commit, checks, runtime gaps, and blockers before asking which branches to integrate.

## Resolved items

- **#30 — Elevated feedback submission limit:** Resolved in production by `private.user_roles`, keyed by immutable account UUID. The two accounts explicitly approved by the owner have the `admin` role. Both feedback RPCs check the role on the server; ordinary accounts are limited to five submissions per rolling 24 hours, while admins are exempt. The role table is private and inaccessible to client roles. This grants only the feedback quota exception; future administrative actions must add their own server-side authorization checks. The current custom account flow does not verify email ownership, so email is used only to locate an account and is never treated as an authorization claim.
