# Supabase Deployment and Project Status

This document describes the Supabase services used by Animonkey Desktop, records the connected project's state, and gives the deployment sequence for an independent Supabase project.

The app-specific steps target a managed Supabase project. Running the Supabase platform itself on your own infrastructure is separate; use Supabase's official [Docker self-hosting guide](https://supabase.com/docs/guides/self-hosting/docker). The function and schema setup in this document has not been validated against a self-hosted stack.

## Migration history and bootstrap prerequisite

**Current deployment status (last checked 2026-12-18):** The active `animonkey` project has 18 recorded migrations, matching all local migration filenames. The 2 MiB feedback-image constraint (`20261218102116_feedback_submission_image_limit`), feedback quota (`20261218125810_feedback_admin_quota`), role-based authorization (`20261218155852_role_based_authorization`), and server-only role lookup (`20261218161137_server_user_role_lookup`) are applied. Ordinary accounts may submit up to five feedback items per rolling 24 hours. Two owner-authorized accounts have the `admin` role in `private.user_roles`; that role currently exempts them from the feedback quota only. The table has RLS enabled, no client-role table grants, and only `service_role` can read it. The `desktop-api` Edge Function is active at version 13 with gateway JWT verification disabled, preserving its existing setting. Version 13 returns the server-resolved role with login, registration, refresh, and authenticated session responses.

**Production read-only status (last checked 2026-12-10):** The active `animonkey` project has 12 migration-ledger entries, and the repository has 12 tracked migration files. All 12 version/name pairs match. The SQL body comparison from 2026-12-09 normalized CRLF/LF line endings and trailing whitespace; it was not byte-for-byte. The older 12-remote-versus-9-local snapshot was reconciled locally in commit `927e4d2`: three missing baseline files were restored from SQL recorded in the remote ledger, and four filenames were corrected to their applied remote versions.

The migration reconciliation changed repository files only. No SQL was applied to production, and `supabase db push` was not run against production. The older 12-remote-versus-9-local discrepancy and its three missing baseline files/four version mismatches are resolved; the current repository and production ledger both contain 12 matching version/name pairs. Earlier disposable QA projects were used for MCP-only bootstrap runs and deleted after owner confirmation; those runs generated replacement `20261210...` ledger versions and did not prove CLI parity. The project `animonkey-bootstrap-cli-qa` (ref `pvglozokvpgmfgwjoluc`) was created empty. On 2026-12-10, Supabase CLI 3.5.0 applied the guarded bootstrap using `db query --file --remote`, applied all 12 checked-in migrations using `migration up --remote`, and verified them using `migration list --remote`; all 12 local versions matched the remote ledger. Supabase MCP independently confirmed all 12 version/name pairs. Read-only SQL found 16 tables across `public` and `next_auth`, all with RLS enabled, the expected private-schema/table grants, the expected extensions, both active retention jobs at their documented schedules, and no rows in the verified account/library tables. The CLI output labeled the target environment `production`, but the project name and explicit ref were the separate QA project; the production ref was never targeted. The owner confirmed permanent deletion on 2026-12-10. The Dashboard displayed a deletion-success toast, and the project list now contains only production `animonkey`. No production write or `supabase db push` was performed. Keep the clean-project verification in [TD-SUPABASE-001](technical-debt/README.md); do not use production as a bootstrap target.

The recorded migration set is not self-contained for an empty Supabase project. The first recorded migration creates the `next_auth` schema but assumes that its adapter tables (`next_auth.users`, `next_auth.sessions`, `next_auth.accounts`, and `next_auth.verification_tokens`) already exist; it does not create those tables. The guarded `supabase/bootstrap/next_auth_schema.sql` file provides that prerequisite outside the migration ledger. Earlier MCP-only bootstraps verified the SQL path but did not establish CLI version parity. The separate 2026-12-10 CLI replay verified the bootstrap and migration ledger on a fresh QA project; the project was deleted after confirmation. See [TD-SUPABASE-001](technical-debt/README.md) for evidence.

The Anivexa runtime update adds `anihq`, `pahenime`, and `anipm` to optional provider-failure reporting, and replaces `mkissa` and `senshi` in the provider-health allowlist. On 2026-11-26, migration `20261126214547_update_anivexa_provider_allowlists.sql` was applied to the connected `animonkey` project as a targeted migration and recorded in its migration history. The two retired providers' latest health snapshots were removed, and the provider constraints were verified against the runtime inventory at that time. The `desktop-api` function was deployed as active version 11 with its existing gateway JWT setting preserved. The migration files and connected history are now aligned; no database write was needed for that reconciliation. This `dev` branch removes the scheduled provider-monitor workflow and script. GitHub will continue running the default-branch copy until this change is integrated there. The deployed health table and migration history remain; its snapshots stop refreshing once the scheduled workflow is removed from the default branch.

The clean-project bootstrap evidence does not cover project-specific feature setup. Data API exposure, Storage setup, and deployment to a separate project remain requirements for any future project. No account/application smoke test was performed against the disposable QA projects; the owner separately confirms all Animonkey 1.3.3 smoke tests passed, so no release smoke test remains open. These notes do not imply that the connected production project's features are down.

The steps below document the required deployment order. The bootstrap script and migrations were applied and verified together on a disposable QA project using the CLI; that project was deleted after owner confirmation on 2026-12-10. See [TD-SUPABASE-001](technical-debt/README.md) for the exact command and results.

## Current connected project

The project status, migration ledger, and Edge Function were verified through Supabase MCP on 2026-12-18:

- Project name: `animonkey`
- Region: `sa-east-1` (São Paulo)
- Project status: active and healthy
- Organization plan: Free (last checked 2026-11-26)
- Database engine: PostgreSQL `17.11.0.003` (PostgreSQL 17)
- Edge Functions: `desktop-api` is active at version 13, with JWT verification disabled at the gateway because the function validates its own desktop bearer sessions.

The connected database records 18 unique migrations, and all 18 remote version/name pairs match the local migration filenames. Read-only verification confirmed the five-submission quota, two `admin` role assignments, service-role-only access to `private.user_roles` and its role lookup, and the 2 MiB feedback-image constraint. The role lookup migration was applied using Supabase CLI 3.5.0, which recorded the checked-in migration version directly.

### Changes in the 1.1.0 Supabase scope

The following Supabase-backed features are present in the connected project:

- Provider failure reporting: a private, RLS-enabled table, a restricted submission RPC, and the 30-day cleanup job. No reports are stored currently.
- Feedback intake: a private, RLS-enabled table, a consent/rate-limited submission RPC, and the 180-day cleanup job. The 50-row read returned two submissions; both matched closed GitHub issues #9 and #10. No raw feedback text or account identifiers are recorded here.
- Anivexa health: a private, RLS-enabled table retaining sanitized snapshots from the monitoring workflow. This `dev` branch removes the workflow; automated updates stop when that removal reaches the default branch.
- Remote notifications: a public-read, 4 KiB JSON bucket and an empty feed object at `v1/feed.json`. The bucket and object were provisioned; the feature has not published any messages.
- Desktop API: active version 11, which includes the account API and the current feedback and provider-reporting endpoints.

The older account, sync, ratings, activity-feed, and avatar components are also present, but were not introduced by the notification-feed setup.

### Supabase-backed application features

| Feature                           | Supabase components                                                                              | Behavior                                                                                                                                                                                                                                                                      |
| --------------------------------- | ------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Desktop account and sessions      | `desktop-api`, `next_auth.users`, `desktop_sessions`, refresh-token and login-attempt tables     | Registration, login, refresh, logout, account/profile updates, password changes, and device sessions use a server-side custom API. The renderer never receives a server key.                                                                                                  |
| Optional account sync             | `watch_later`, `episode_progress`, `anime_ratings`, `desktop_sync_tombstones`, and `desktop-api` | Signed-in users can sync supported library, progress, and rating data. Local data remains usable offline. Tombstones carry deletions across devices.                                                                                                                          |
| Activity feed and privacy         | `activity_feed`, profile privacy settings, and database triggers                                 | Started-watching, completed-episode, and rating activity is generated server-side according to the user's sharing preference.                                                                                                                                                 |
| Avatar images                     | Public `avatars` Storage bucket and `desktop-api`                                                | The API validates and manages profile images. The existing bucket accepts JPEG, PNG, WebP, and GIF.                                                                                                                                                                           |
| Feedback intake                   | `feedback_submissions`, feedback submission RPCs, `desktop-api`, and `pg_cron`                   | Authenticated users may submit, review, and edit their own consented feedback while it is still submitted, optionally with one private JPEG, PNG, or WebP image up to 2 MiB. Maintainers manage status. Records and images follow the 180-day retention and account deletion. |
| Optional provider failure reports | `provider_failure_reports`, `desktop_report_provider_failure`, `desktop-api`, and `pg_cron`      | With opt-in, an authenticated client can report allow-listed HTTP 502/503/504 provider lookup failures. Reports are deduplicated and rate-limited, then deleted after 30 days.                                                                                                |
| Anivexa provider health (legacy)  | Private-to-clients `anivexa_provider_health` table                                               | Retains sanitized provider snapshots. This `dev` branch removes the writer; the default-branch workflow remains active until this change is integrated there.                                                                                                                 |
| Maintainer announcements          | Public `desktop-notifications` Storage bucket and static JSON file                               | The client reads a reviewed broadcast feed at most every six hours with jitter. It does not use an Edge Function, application-table query, Realtime subscription, or account identifier for feed reads.                                                                       |

AniList catalog requests, the embedded Anivexa playback runtime, offline library state, and local episode notifications do not depend on Supabase. Only the account-backed features above require the desktop API.

### Database, scheduled jobs, and Storage state

- The last documented read-only check of the provider health table was on 2026-12-03 at 06:39 UTC: it found 12 sample rows, with 4 healthy, 6 unavailable, and 2 indeterminate statuses. These observations were never provider-wide availability guarantees. The scheduled workflow continues on the default branch until this change is integrated.
- The feedback table contains two submissions; both match closed issues #9 and #10. The provider failure report table has no submissions (count: 0).
- Both cleanup jobs are active: provider failure reports are retained for 30 days, and feedback records for 180 days.
- Feedback status tracking adds a local migration and `desktop-api` actions for listing and editing each user's own submissions. These changes have not been applied to the connected project; deploy the migration before deploying the matching function update.
- The existing public `avatars` bucket is limited to image MIME types.
- The `desktop-notifications` bucket is public-read, limited to JSON and 4,096 bytes per object. Its only object is `v1/feed.json` (89 bytes), with `Cache-Control: max-age=3600`. The feed is empty; no broadcast messages are published. There are no broad Storage object write policies.
- The notification feed adds no Edge Function calls. At 20 active client profiles, its conservative estimate is up to 2,500 reads and about 10.24 MB per month. Total project egress was not inspected during this audit.

### GitHub Actions configuration

Configure these in the repository that will run the workflows:

| Name                            | GitHub setting      | Used by                                                                                                      |
| ------------------------------- | ------------------- | ------------------------------------------------------------------------------------------------------------ |
| `VITE_DESKTOP_API_URL`          | Repository variable | Windows CI and stable package builds; use the project's `/functions/v1/desktop-api` URL.                     |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | Repository variable | Windows CI and stable package builds. This public key may be bundled in the app.                             |
| `SUPABASE_PROJECT_URL`          | Repository variable | Manually dispatched reviewed-feedback workflow.                                                              |
| `SUPABASE_SECRET_API_KEY`       | Repository secret   | Server-side REST access for the reviewed-feedback workflow. Never expose it to Vite, Electron, or a package. |

The reviewed-feedback workflow remains manually dispatched. See the [feedback-to-Issue workflow](feedback-issue-workflow.md) for its procedure.

## Deployment sequence for an independent project

### 1. Create and configure the Supabase project

Create a project and keep its database password in a password manager. Use a current Supabase CLI release. CLI v3 targets the local stack by default, so always include `--remote` on commands intended for the hosted project.

Enable or confirm the extensions required by the migrations, including `pg_cron`, `pgcrypto`, and `uuid-ossp`, where not already available. The hosted project uses PostgreSQL 17.

### 2. Provision the NextAuth adapter tables

For a brand-new, otherwise empty Supabase project, run [`supabase/bootstrap/next_auth_schema.sql`](../supabase/bootstrap/next_auth_schema.sql) once in the SQL Editor as `postgres`, before applying any migration. The script creates `next_auth.users`, `next_auth.sessions`, `next_auth.accounts`, and `next_auth.verification_tokens` from the live adapter schema. It fails closed if the project already has the `next_auth` or `private` schema, or any of the Animonkey account and activity tables. Do not run it against an existing project or to reconcile migration history.

The bootstrap file is a prerequisite, not a migration, and does not create a CLI ledger entry. The first recorded migration creates the remaining public account, library, and activity tables together with their policies and trigger functions, but assumes the adapter tables already exist. The file was statically compared with the live `next_auth` columns, constraints, indexes, RLS flags, and grants. A clean-project run was completed and revalidated on the disposable QA project below; it did not change the production project.

#### Verified clean-project run

The bootstrap was executed on 2026-12-09 UTC against a new disposable project created for this test:

- **Project:** `animonkey-bootstrap-qa` (`eepumxbvajwlavaxqyqf`), `sa-east-1`; created at `2026-12-09 00:23 UTC`.
- **Database:** PostgreSQL `17.12` (`170012`). The bootstrap SQL ran as `postgres` through the connected Supabase MCP SQL interface. The 12 checked-in migrations were applied through the MCP SQL/migration tools; the ledger was repaired only after their SQL had succeeded.
- **CLI:** Supabase CLI was not installed on the workstation and was not used for this run. `supabase db push` was not run. The MCP migration-list result was used to verify the remote history against the local migration filenames.
- **Adapter tables:** Exactly `accounts`, `sessions`, `users`, and `verification_tokens` exist in `next_auth`; all four have RLS enabled. No adapter rows were created.
- **Grants:** `anon` has no `next_auth` schema usage or `users` select; `authenticated` has schema usage but no `users` select; `service_role` has schema usage and `users` select.
- **Migrations:** The remote ledger contains all 12 local version/name pairs, without missing, duplicate, or unexpected entries.
- **Database prerequisites:** `pg_cron`, `pgcrypto`, and `uuid-ossp` are installed. The `desktop-feedback-retention` (`17 3 * * *`) and `desktop-provider-failure-retention` (`37 3 * * *`) jobs are active.
- **Scope:** No Edge Function was deployed, no Storage bucket or Data API setting was changed, no account/application smoke test was run, and no production project was written.
- **Current status:** The owner requested deletion after the historical bootstrap review. The QA project was permanently deleted through the Supabase dashboard on 2026-12-09. It is no longer available for a fresh SQL recheck; no production project was modified.

#### Verified CLI replay

- **Project:** `animonkey-bootstrap-cli-qa` (`pvglozokvpgmfgwjoluc`), `sa-east-1`, PostgreSQL `17.12`; created empty and confirmed healthy before any SQL was applied.
- **CLI:** Supabase CLI `3.5.0`, invoked with `pnpm dlx`.
- **Commands:** `pnpm dlx supabase db query --file supabase/bootstrap/next_auth_schema.sql --remote=pvglozokvpgmfgwjoluc --yes`; `pnpm dlx supabase migration up --remote=pvglozokvpgmfgwjoluc --yes`; then `pnpm dlx supabase migration list --remote=pvglozokvpgmfgwjoluc`.
- **Migrations:** The CLI applied all 12 checked-in SQL files. Its post-run migration list reported each local version equal to its remote version. Supabase MCP independently returned the same 12 version/name pairs as the repository; no missing, duplicate, unexpected, or remapped version was found.
- **Schema checks:** All 16 tables across `public` and `next_auth` have RLS enabled. The four `next_auth` adapter tables exist. `anon` has no schema usage or user-table read; `authenticated` has schema usage but no user-table read; `service_role` has schema usage and user-table read.
- **Database jobs and extensions:** `pg_cron`, `pgcrypto`, and `uuid-ossp` are installed. `desktop-feedback-retention` is active at `17 3 * * *`; `desktop-provider-failure-retention` is active at `37 3 * * *`.
- **Target verification:** CLI output included the environment label `production`, but every command used the explicit QA project ref above and returned the matching QA project name. The connected production ref was not targeted.
- **Scope:** No account data was seeded, no Edge Function or Storage configuration was changed, no app smoke test was run, and no production write or `supabase db push` occurred.
- **Cleanup:** The owner confirmed deletion on 2026-12-10. The Dashboard displayed a success toast, and the organization project list now contains only production `animonkey`.

The read-only queries below can be used to verify another disposable run. Do not record database passwords, API keys, or other credentials.

Before running the bootstrap, confirm the target is empty. The script enforces these preconditions itself; this read-only query provides a separate record:

```sql
SELECT
  to_regnamespace('next_auth') IS NULL AS no_next_auth_schema,
  to_regnamespace('private') IS NULL AS no_private_schema,
  to_regclass('public.users') IS NULL AS no_users_table,
  to_regclass('public.watch_later') IS NULL AS no_watch_later_table,
  to_regclass('public.episode_progress') IS NULL AS no_episode_progress_table,
  to_regclass('public.anime_ratings') IS NULL AS no_anime_ratings_table,
  to_regclass('public.activity_feed') IS NULL AS no_activity_feed_table;
```

All columns should be `true`. Run [`supabase/bootstrap/next_auth_schema.sql`](../supabase/bootstrap/next_auth_schema.sql) once in the SQL Editor as `postgres`, then capture the results of these read-only checks:

```sql
SELECT table_name
FROM information_schema.tables
WHERE table_schema = 'next_auth'
  AND table_name IN ('users', 'accounts', 'sessions', 'verification_tokens')
ORDER BY table_name;
```

This should return exactly four rows. Confirm all four tables have row-level security enabled:

```sql
SELECT tablename, rowsecurity
FROM pg_tables
WHERE schemaname = 'next_auth'
ORDER BY tablename;
```

This should return exactly four rows with `rowsecurity = true`. Confirm the schema and table grants match the bootstrap policy:

```sql
SELECT
  has_schema_privilege('anon', 'next_auth', 'USAGE') AS anon_schema_usage,
  has_schema_privilege('authenticated', 'next_auth', 'USAGE') AS authenticated_schema_usage,
  has_schema_privilege('service_role', 'next_auth', 'USAGE') AS service_role_schema_usage,
  has_table_privilege('anon', 'next_auth.users', 'SELECT') AS anon_can_read_users,
  has_table_privilege('authenticated', 'next_auth.users', 'SELECT') AS authenticated_can_read_users,
  has_table_privilege('service_role', 'next_auth.users', 'SELECT') AS service_role_can_read_users;
```

Expected values are `false`, `true`, `true`, `false`, `false`, and `true`, respectively. After applying all 12 migrations to the disposable project, record `supabase migration list --remote` showing each checked-in version applied with no pending or unexpected versions. If applying SQL manually, separately record the successful SQL execution and only repair ledger entries after confirming their SQL was applied, as described above. Record which deployment smoke checks from section 8 passed; do not include credentials or personal data in the evidence.

### 3. Install the schema migrations

After the adapter tables are present and the project is linked:

1. Authenticate the CLI with `supabase login`.
2. Link the working copy to the new project with `supabase link --project-ref <project-ref>`.
3. Compare the local and remote migration history with `supabase migration list --remote`; the 12 baseline migrations and the feedback tracking and image migrations applied on 2026-12-17 should be present.
4. Preview pending changes using `supabase db push --dry-run --remote`.
5. Review the preview, then apply with `supabase db push --remote`.

The CLI tracks applied files in Supabase's migration history. When using SQL Editor to apply files manually, provision the adapter tables first, then apply these migration files in version order:

1. `20261111155642_complete_animonkey_auth_sync_schema.sql`
2. `20261111155851_allow_private_trigger_execution.sql`
3. `20261111160004_combine_user_profile_select_policy.sql`
4. `20261111173501_desktop_auth_sessions_and_limits.sql`
5. `20261111181828_desktop_sync_tombstones.sql`
6. `20261111193934_desktop_anime_ratings.sql`
7. `20261111222217_desktop_activity_started_watching_updates.sql`
8. `20261111225606_desktop_activity_episode_completed.sql`
9. `20261124011402_provider_failure_reporting.sql`
10. `20261124011630_feedback_intake.sql`
11. `20261124020952_anivexa_provider_health.sql`
12. `20261126214547_update_anivexa_provider_allowlists.sql`
13. `20261217221200_feedback_submission_tracking.sql`
14. `20261217221215_feedback_submission_images.sql`

Manual SQL execution does not automatically add those files to the CLI migration ledger. After verifying that a migration's SQL has actually been applied, `supabase migration repair <version> --status applied --remote` can update its history record; it does not run the SQL. Use repair only to record a migration that has already been applied, never as a substitute for applying or verifying its SQL.

Never use `supabase db reset --remote` for production data. Use `supabase db reset` only with a disposable local development database.

### 4. Expose the account schema to the Data API

The Edge Function reads and writes the `next_auth` schema using the Supabase Data API. Add `next_auth` to the project's exposed schemas while retaining `public`, then save the Data API settings. The function still uses a server-side secret key and explicit database grants; exposing a schema does not grant the desktop client direct access.

### 5. Deploy the desktop API

From the repository root, deploy the function after its migrations:

```sh
supabase functions deploy desktop-api
```

The checked-in `supabase/config.toml` sets `verify_jwt = false` for this function. Keep the function's own bearer-token validation and authorization checks intact. Supabase injects server credentials into the Edge Function runtime; do not set or package a service-role or secret API key as a Vite variable.

For local development, run the Supabase stack and function using the official CLI workflow. The local stack is for development and testing, not a production self-hosted deployment.

### 6. Create the notification feed bucket

In **Storage**, create a bucket named `desktop-notifications` with:

- Public bucket enabled for broadcast reads.
- Maximum object size of 4,096 bytes.
- Allowed MIME type `application/json`.
- No public or authenticated write policy.

Upload `docs/remote-notification-feed.json` to `v1/feed.json` with content type `application/json` and cache control `max-age=3600`. When updating the feed, replace that object rather than uploading a duplicate path. Review every message before publishing; the file is public and has no draft area.

The `avatars` bucket is a separate profile-image feature and must not be reused for notification content.

### 7. Configure the application and repository workflows

For a local development build, set `VITE_DESKTOP_API_URL` to the new function URL and `VITE_SUPABASE_PUBLISHABLE_KEY` to the new project's publishable key in the local environment file. These are public build-time values.

For GitHub builds, configure the four repository variables/secrets in the table above. The two `VITE_*` variables must be present in both the Windows CI and stable release workflows. Never add the server-side secret key to the app build.

### 8. Verify the deployment

- Confirm the migration list has no missing, duplicate, or unexpected versions.
- Confirm `desktop-api` is active and the account endpoints reject invalid sessions.
- Confirm `next_auth` is exposed and the server-side function can reach its tables and RPCs.
- Confirm both retention jobs are active in `cron.job`.
- Fetch `/storage/v1/object/public/desktop-notifications/v1/feed.json` and verify HTTP 200, JSON content type, and the expected cache header.
- Test account registration, login, session refresh, sync, feedback submission, and the optional provider-reporting path in a non-production project before distributing a build.

For current CLI behavior, see the official [Supabase migration workflow](https://supabase.com/docs/guides/local-development/cli-workflows), [Edge Function deployment guide](https://supabase.com/docs/guides/functions/deploy), and [function secrets guide](https://supabase.com/docs/guides/functions/secrets).
