# GitHub feedback issue requirements

This document records product requirements from the linked GitHub issue
descriptions. It does not add implementation assumptions about notification
placement, duration, queue behavior, persistence, or delivery channel.

## Issue #9: Notifications and action feedback

Source: [Refactor notifications and provide feedback for user actions](https://github.com/DaniHRE/animonkey-electron/issues/9)

- Refactor the application's general notification component so notifications
  can be shown separately by category.
- Show visible feedback after user actions that call for a notification. This
  applies broadly and is not limited to saving an anime or sharing it.
- Support separate notification categories for:
  - Actions taken in the application
  - System notifications
  - Anime and episode alerts
  - Update alerts

The original feedback described confirmation after saving or sharing an anime;
the issue scope now covers all user actions that should produce visible
notification feedback.

## Issue #10: Refresh the profile image after a change

Source: [Refresh the profile image immediately after it is changed](https://github.com/DaniHRE/animonkey-electron/issues/10)

- Update the profile image in the interface immediately after it is changed.
- Show the updated image consistently across tabs without requiring an
  application restart.

## Issue #26: Review and track submitted feedback

Source: [Let users review and track submitted feedback](https://github.com/DaniHRE/animonkey-electron/issues/26)

- Let signed-in users review their own feedback submissions and edit the title
  and description while the status is `submitted`.
- Show the maintainer-managed statuses `submitted` (Enviado), `read` (Lido),
  and `in_progress` (Em implementação).
- Scope list and edit operations to the authenticated user. Do not let the
  desktop client set workflow status values.
- Keep feedback records in the existing 180-day retention and account-export
  behavior.
