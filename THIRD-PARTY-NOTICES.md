# Third-Party Notices

## JASSUB 1.8.8

Animonkey uses JASSUB to render existing SSA/ASS subtitle tracks through libass. JASSUB's JavaScript wrapper is distributed under the MIT License; its license text is included at `licenses/jassub/LICENSE`. The upstream distribution's copyright notices and component license inventory are included at `licenses/jassub/COPYRIGHT`.

The published JASSUB package declares the combined license expression `LGPL-2.1-or-later AND (FTL OR GPL-2.0-or-later) AND MIT AND MIT-Modern-Variant AND ISC AND NTP AND Zlib AND BSL-1.0` for the renderer and bundled components. The dependency is pinned to version 1.8.8 to match the renderer methods expected by the pinned Vidstack integration; upstream marks pre-2.0 versions unmaintained. Its source and component license inventory are available from the [JASSUB repository](https://github.com/ThaUnknown/jassub), including [`Makefile_licence`](https://github.com/ThaUnknown/jassub/blob/main/Makefile_licence). The upstream project documents its libass build and source retrieval process in the repository README.

The app disables local and remote font discovery in JASSUB. Subtitle rendering uses the subtitle-provided fonts and JASSUB's bundled fallback font; it does not query the operating system or fetch fonts from Google Fonts.
