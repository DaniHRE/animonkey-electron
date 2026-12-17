# Technical Debt

This index records observed issues for prioritization and future correction. A technical hypothesis is not a confirmed cause until it has been reproduced.

## TD-PLAYER-001 — ASS/SSA caption rendering

- **Status:** Resolved in stable release [v1.3.2](https://github.com/DaniHRE/animonkey-electron/releases/tag/v1.3.2).
- **Area:** Player / Vidstack caption rendering.
- **Evidence:** [Attached capture](./TD-PLAYER-001-caption-artifacts.png), observed in _Overgeared_, episode 2, near 21:28.
- **Observed behavior:** The owner reported that captions were not visible while playback was running. The capture also contains ASS-style drawing commands and a long item description rendered as text.
- **Resolution:** ASS/SSA tracks now use the bundled JASSUB/libass renderer. Its caption canvas follows the video frame. Provider discovery, media fetching, and VTT/SRT rendering were not changed.
- **Verification:** Automated Electron integration coverage confirms default-track selection, video advancement, caption-canvas sizing, and rendered caption pixels. The owner then confirmed visible captions and normal playback in `pnpm start` on 2026-12-09.
- **Closure:** The owner verified captions in the development app, and the Windows x64 package passed release verification. No packaged interactive session was performed.

## TD-ANIVEXA-499 — Electron cancellation returns internal HTTP 499

- **Status:** Closed for the Electron IPC and renderer contract. HTTP 499 is a synthetic empty response used to settle an intentionally cancelled IPC request. The renderer request still rejects with the original `AbortSignal` reason, and the query service rethrows when its query signal is aborted, preserving cancellation semantics instead of reporting a provider failure.
- **Area:** Renderer query cancellation, preload bridge, Electron IPC, and the Anivexa UtilityProcess.
- **Evidence:** On 2026-12-10, the focused Electron cancellation command (`pnpm exec node --test tests/anivexa-request-cancellation.test.mjs tests/anivexa-desktop-request.test.mjs tests/anivexa-ipc-cancellation.test.mjs`) passed 6 tests with 0 failures. This includes the hidden-window integration harness using the actual preload, main runtime, registered IPC handlers, UtilityProcess, and a controlled fake API. It verified preservation of the abort reason, observation of the request signal by the API handler, the internal `{ status: 499, body: '' }` response, and a successful follow-up request.
- **Scope boundary:** This closes the Electron-side 499 behavior. It does not verify that Anivexa stops outbound provider requests after cancellation; that is separate API behavior and was not changed or tested here. No live provider or packaged GUI session was used.
- **Constraint:** Keep the internal 499 marker from being reported as a provider HTTP failure. Do not infer provider availability from this cancellation response.

## TD-SUPABASE-001 — Repeatable clean-project bootstrap

- **Status:** Resolved. Exact CLI replay and clean-project bootstrap were verified on disposable QA, and the QA project was permanently deleted after owner confirmation. Production and local migrations each contain the same 12 version/name pairs. Supabase CLI 3.5.0 applied the guarded bootstrap with `db query --file --remote`, applied the migrations with `migration up --remote`, and verified them with `migration list --remote`. No `supabase db push` or production write was performed.
- **Area:** Supabase project bootstrap, migration history, and deployment reproducibility.
- **Evidence:** The historical MCP-based run used `animonkey-bootstrap-qa` in `sa-east-1` on PostgreSQL 17.12 and was permanently deleted through the dashboard on 2026-12-09 after explicit owner confirmation. The original 12-remote-versus-9-local discrepancy (three missing baseline files and four filename/version mismatches) was corrected locally in commit `927e4d2`; no production SQL was applied. A separate 2026-12-10 MCP QA replay applied the SQL but generated new `20261210...` ledger versions; that project was also deleted after owner confirmation. The current project `animonkey-bootstrap-cli-qa` (ref `pvglozokvpgmfgwjoluc`, `sa-east-1`, PostgreSQL 17.12) was independently created empty. CLI 3.5.0 applied `supabase/bootstrap/next_auth_schema.sql` using `db query --file --remote`, then all 12 tracked SQL files using `migration up --remote`. The post-run CLI migration list showed all 12 local versions equal to their remote versions; Supabase MCP independently confirmed the exact 12 version/name pairs. Read-only SQL found 16 tables across `public` and `next_auth`, all with RLS enabled; the four adapter tables and grants matched the bootstrap expectations. `pg_cron`, `pgcrypto`, and `uuid-ossp` were installed, and both retention jobs were active at their documented schedules. No CLI command targeted production, and no `supabase db push` was run. The owner confirmed permanent deletion on 2026-12-10; the Dashboard displayed a success toast and the Supabase project list now contains only production `animonkey`.
- **Next action:** None for the CLI replay or clean-project bootstrap. Do not create another project or use production as the bootstrap target without a new request.
- **Acceptance criteria:** Met on 2026-12-10. The guarded bootstrap and all 12 tracked migrations were applied to a fresh disposable project; the exact 12 version/name pairs, RLS state, grants, extensions, and retention jobs were verified, then the project was deleted. No credentials or personal data were recorded.
- **Constraint:** Do not run `supabase db push`, deploy, or otherwise write to a Supabase project without separate explicit authorization. Never use the existing production project as the disposable bootstrap target.
