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
