# Technical Debt

This index records observed issues for prioritization and future correction. A technical hypothesis is not a confirmed cause until it has been reproduced.

## TD-PLAYER-001 — Caption artifacts and line breaks

- **Status:** Implementation and synthetic Electron smoke test pass on `fix/ass-caption-rendering`; awaiting comparison with the original provider caption and playback review. Not integrated into `dev`.
- **Area:** Player / Vidstack caption rendering.
- **Evidence:** [Attached capture](./TD-PLAYER-001-caption-artifacts.png), observed in _Overgeared_, episode 2, near 21:28.
- **Observed behavior:** During normal dialogue, unrelated text and line breaks appear as captions, including strings resembling drawing instructions (`m 1 l 245 ...`) and long item descriptions. The capture does not establish which caption format produced the artifact.
- **Expected behavior:** Render only timed caption content, without drawing commands, metadata, or unrelated messages. Line breaks should follow the cue and remain readable.
- **Cause:** The drawing text in the capture resembles an ASS vector-drawing command, and the player had no libass renderer registered for ASS/SSA tracks. This is a plausible cause, not yet confirmed against the original track: the capture does not establish its format, and the long item-description line has not been compared with the source subtitle file.
- **Progress:** The branch registers JASSUB only for ASS/SSA tracks and bundles its local worker, WASM, fallback font, and upstream license inventory. The Vite production build, TypeScript check, lint, formatting check, and hidden Electron smoke test pass. The smoke test renders dialogue and a valid ASS vector under the renderer CSP, with no track error. Its fixture now emits video frames continuously; the previous zero-pixel result came from a static synthetic video and a malformed vector fixture, not a failed render. No provider fetching code or VTT/SRT rendering path was changed.
- **Next investigation:** Compare a sanitized copy of the original provider track at the reported timestamp and verify line breaks and the long item-description cue. Review playback visually when the source track is available. Keep VTT/SRT behavior unchanged and do not change provider fetching.
- **Acceptance criteria:** Document a reproduction, isolate the cause, and add a representative fixture. No drawing command or metadata may render as caption text, line breaks must be correct, and other supported formats must continue to work.

## TD-ANIVEXA-499 — Real cancellation-path reproduction

- **Status:** The owner keeps production follow-up deferred as technical debt. A Windows-only end-to-end harness bundles the actual renderer helper, preload, and main runtime, then exercises the registered IPC handlers and UtilityProcess worker through a hidden BrowserWindow against a controlled fake API. It verifies the original abort reason, the API's matching `AbortSignal`, the internal HTTP 499 response, and a subsequent HTTP 200. The test passed three consecutive runs. No production behavior change was made, and no provider failure was reproduced.
- **Area:** Renderer cancellation, preload bridge, Electron IPC, and the Anivexa UtilityProcess.
- **Evidence:** `AnivexaRuntime.cancel()` rejects an expected renderer cancellation, and the IPC handler maps only that specific cancellation to an internal HTTP 499 response. `tests/anivexa-ipc-cancellation.test.mjs` exercises the actual bridge and runtime path with a controlled fake API. The test confirms the abort reason, abort signal, 499 response, and a following 200 response. A previous request to `/episodes/200294` returned HTTP 200 and did not reproduce an unexpected provider failure.
- **Next investigation:** If a future report indicates a user-visible failure beyond the expected abort, reproduce it in the packaged app with a deterministic request before changing production behavior. Keep any provider or account reporting side effects out of the controlled cancellation test.
- **Acceptance criteria:** The current development path meets the cancellation criteria under the controlled test. Packaged playback and live-provider cancellation remain unverified; the expected 499 must remain separate from provider failures, and successful requests must retain their existing behavior.
- **Constraint:** Keep the distinction between an expected abort and a provider failure. Do not infer provider availability from this internal status.

## TD-SUPABASE-001 — Clean-project bootstrap evidence

- **Status:** Complete for clean-project bootstrap and migration reproducibility. Verified on 2026-12-09 UTC in the newly created disposable `animonkey-bootstrap-qa` project. The production project was not changed.
- **Area:** Supabase project bootstrap, migration history, and deployment reproducibility.
- **Evidence:** The run used project `eepumxbvajwlavaxqyqf` in `sa-east-1` (created 2026-12-09 00:23 UTC) on PostgreSQL 17.12. The bootstrap created exactly four `next_auth` adapter tables; all four have RLS enabled and the expected grants. All 12 local migration version/name pairs appear exactly once in the remote ledger. Required extensions and both retention jobs were present. Supabase MCP was used; the CLI was not installed or used, and `supabase db push` was not run. [`supabase-deployment.md`](../supabase-deployment.md) records the evidence and the checks for future runs.
- **Next investigation:** None for the clean-project bootstrap. Deployment of `desktop-api`, Data API exposure, Storage setup, and application-level account smoke tests remain separate project-setup work and were not performed in this bootstrap check.
- **Acceptance criteria:** Met for the MCP-based run: UTC date, disposable project reference/region, PostgreSQL version, execution path, successful bootstrap, four adapter tables, RLS and grants, and all 12 migration entries with no missing, duplicate, or unexpected versions are recorded. The CLI was not used, so no CLI version is claimed. No credentials or personal data were recorded.
- **Constraint:** Do not run `supabase db push`, deploy, or otherwise write to a Supabase project without separate explicit authorization. Never use the existing production project as the disposable bootstrap target.
