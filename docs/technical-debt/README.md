# Technical Debt

This index records observed issues for prioritization and future correction. A technical hypothesis is not a confirmed cause until it has been reproduced.

## TD-PLAYER-001 — Caption artifacts and line breaks

- **Status:** Resolved in stable release [v1.3.2](https://github.com/DaniHRE/animonkey-electron/releases/tag/v1.3.2).
- **Area:** Player / Vidstack caption rendering.
- **Evidence:** [Attached capture](./TD-PLAYER-001-caption-artifacts.png), observed in _Overgeared_, episode 2, near 21:28.
- **Observed behavior:** The owner reported no visible captions while playback was running and later confirmed that the CC control was on. The screenshot also contains ASS-style drawing commands and a long item description rendered as text.
- **Expected behavior:** Render only timed caption content, without drawing commands, metadata, or unrelated messages. Line breaks should follow the cue and remain readable.
- **Cause:** The provider returned an ASS track for the reported ReAnime HD-2 source. A hidden Electron test that exercises Vidstack's default `<Track>` selection renders its timed dialogue when JASSUB uses the DOM-thread canvas. The user's visible runtime showed no captions with the old default configuration. Hidden-window capture cannot compare the OffscreenCanvas path: it returned no screenshot pixels even when the DOM-thread canvas test independently measured rendered pixels. OffscreenCanvas compositing remains the leading explanation, not a confirmed packaged-runtime cause.
- **Progress:** A live read-only request to `/watch/212888/sub/2` returned HTTP 200 with 13 subtitle tracks for HD-2. The PT-BR ASS file returned HTTP 200 (`text/x-ssa`, 61,652 bytes), contains 483 dialogue cues, and has five cues active at 21:28. A direct JASSUB render of that file at the reported time produced nonzero caption pixels. A separate hidden Electron integration test now verifies that Vidstack selects the default PT-BR ASS track, the video advances, the JASSUB canvas matches the player dimensions, and caption/vector pixels are rendered. No source-fetching, media-proxy, VTT, or SRT behavior changed.
- **Acceptance criteria:** Met for the owner-reviewed development flow and the Electron integration fixture. Existing provider discovery, media fetching, and VTT/SRT behavior remain unchanged.
- **Closure:** The owner confirmed visible captions in `pnpm start`; the Windows x64 package passed release verification. No packaged interactive session was performed.

## TD-ANIVEXA-499 — Real cancellation-path reproduction

- **Status:** The owner keeps production follow-up deferred as technical debt. A Windows-only end-to-end harness bundles the actual renderer helper, preload, and main runtime, then exercises the registered IPC handlers and UtilityProcess worker through a hidden BrowserWindow against a controlled fake API. It verifies the original abort reason, the API's matching `AbortSignal`, the internal HTTP 499 response, and a subsequent HTTP 200. The test passed three consecutive runs. No production behavior change was made, and no provider failure was reproduced.
- **Area:** Renderer cancellation, preload bridge, Electron IPC, and the Anivexa UtilityProcess.
- **Evidence:** `AnivexaRuntime.cancel()` rejects an expected renderer cancellation, and the IPC handler maps only that specific cancellation to an internal HTTP 499 response. `tests/anivexa-ipc-cancellation.test.mjs` exercises the actual bridge and runtime path with a controlled fake API. The test confirms the abort reason, abort signal, 499 response, and a following 200 response. A previous request to `/episodes/200294` returned HTTP 200 and did not reproduce an unexpected provider failure.
- **Next investigation:** If a future report indicates a user-visible failure beyond the expected abort, reproduce it in the packaged app with a deterministic request before changing production behavior. Keep any provider or account reporting side effects out of the controlled cancellation test.
- **Acceptance criteria:** The current development path meets the cancellation criteria under the controlled test. Packaged playback and live-provider cancellation remain unverified; the expected 499 must remain separate from provider failures, and successful requests must retain their existing behavior.
- **Constraint:** Keep the distinction between an expected abort and a provider failure. Do not infer provider availability from this internal status.

## TD-SUPABASE-001 — Clean-project bootstrap evidence

- **Status:** Complete for the recorded clean-project bootstrap and migration evidence. Verified on 2026-12-09 UTC in the separately created `animonkey-bootstrap-qa` project. The production project was not changed. A current project lookup reports the QA project as `INACTIVE`; a fresh SQL recheck could not be completed, and no restore or write was attempted.
- **Area:** Supabase project bootstrap, migration history, and deployment reproducibility.
- **Evidence:** The run used project `eepumxbvajwlavaxqyqf` in `sa-east-1` (created 2026-12-09 00:23 UTC) on PostgreSQL 17.12. The bootstrap created exactly four `next_auth` adapter tables; all four have RLS enabled and the expected grants. All 12 local migration version/name pairs appear exactly once in the remote ledger. Required extensions and both retention jobs were present. Supabase MCP was used; the CLI was not installed or used, and `supabase db push` was not run. [`supabase-deployment.md`](../supabase-deployment.md) records the evidence and the checks for future runs.
- **Next investigation:** Recheck the QA project only if it becomes available again. Deployment of `desktop-api`, Data API exposure, Storage setup, and application-level account smoke tests remain separate project-setup work and were not performed in this bootstrap check.
- **Acceptance criteria:** Met for the MCP-based run: UTC date, disposable project reference/region, PostgreSQL version, execution path, successful bootstrap, four adapter tables, RLS and grants, and all 12 migration entries with no missing, duplicate, or unexpected versions are recorded. The CLI was not used, so no CLI version is claimed. No credentials or personal data were recorded.
- **Constraint:** Do not run `supabase db push`, deploy, or otherwise write to a Supabase project without separate explicit authorization. Never use the existing production project as the disposable bootstrap target.
