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

## TD-ANIVEXA-499 — Real cancellation-path reproduction

- **Status:** The owner keeps the live-provider cancellation follow-up deferred as technical debt. The owner confirms all Animonkey 1.3.3 smoke tests passed on 2026-12-09; no smoke test remains open. A Windows-only end-to-end harness bundles the actual renderer helper, preload, and main runtime, then exercises the registered IPC handlers and UtilityProcess worker through a hidden BrowserWindow against a controlled fake API. It verifies the original abort reason, the API's matching `AbortSignal`, the internal HTTP 499 response, and a subsequent HTTP 200. The test passed three consecutive runs. No production behavior change was made, and no provider failure was reproduced.
- **Area:** Renderer cancellation, preload bridge, Electron IPC, and the Anivexa UtilityProcess.
- **Evidence:** `AnivexaRuntime.cancel()` rejects an expected renderer cancellation, and the IPC handler maps only that specific cancellation to an internal HTTP 499 response. `tests/anivexa-ipc-cancellation.test.mjs` exercises the actual bridge and runtime path with a controlled fake API. The test confirms the abort reason, abort signal, 499 response, and a following 200 response. A previous request to `/episodes/200294` returned HTTP 200 and did not reproduce an unexpected provider failure.
- **Next investigation:** If a future report indicates a user-visible failure beyond the expected abort, reproduce it in the packaged app with a deterministic request before changing production behavior. Keep any provider or account reporting side effects out of the controlled cancellation test.
- **Acceptance criteria:** The controlled development cancellation path is covered, and the owner confirms all 1.3.3 smoke tests passed. Live-provider cancellation remains intentionally unverified while this item is deferred; keep expected 499 responses separate from provider failures and preserve successful request behavior.
- **Constraint:** Keep the distinction between an expected abort and a provider failure. Do not infer provider availability from this internal status.

## TD-SUPABASE-001 — Repeatable clean-project bootstrap

- **Status:** Partially complete. The historical MCP-based clean-project bootstrap and migration evidence are documented; independent repeatability verification through the documented Supabase CLI workflow remains pending because the QA project was deleted on 2026-12-09 at the owner's request.
- **Area:** Supabase project bootstrap, migration history, and deployment reproducibility.
- **Evidence:** The run used the disposable `animonkey-bootstrap-qa` project in `sa-east-1` on PostgreSQL 17.12. The bootstrap created exactly four `next_auth` adapter tables; all four had RLS enabled and the expected grants. The 12 local migration version/name pairs appeared exactly once in its remote ledger. Required extensions and both retention jobs were present. Supabase MCP was used; the CLI was not installed or used, and `supabase db push` was not run. The project was permanently deleted through the dashboard on 2026-12-09 after explicit owner confirmation; the historical run cannot be freshly rechecked. [`supabase-deployment.md`](../supabase-deployment.md) records the run and the read-only checks for future verification.
- **Next investigation:** When a new disposable project is available and separately authorized, repeat the bootstrap with the documented CLI workflow, record its CLI version and remote migration list, and capture the read-only schema/grant checks. Deployment of `desktop-api`, Data API exposure, and Storage setup are separate requirements for that future project; they are not open smoke tests for the released app.
- **Acceptance criteria:** Do not close this debt until an empty disposable project has a reproducible documented bootstrap, the four adapter tables and grants are verified, and all 12 expected migrations are applied once through the supported CLI path. No credentials or personal data should be recorded.
- **Constraint:** Do not run `supabase db push`, deploy, or otherwise write to a Supabase project without separate explicit authorization. Never use the existing production project as the disposable bootstrap target.
