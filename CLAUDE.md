# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Running

Static vanilla JS app: no build step, no package manager, no tests, no linter. Scripts are classic `<script>` tags (not modules) so the app also works when `index.html` is opened via `file://`.

    python3 -m http.server 5178    # then visit http://localhost:5178

After changing any JS/CSS file, bump the `?v=N` cache-busting query on **all** asset tags in `index.html` (they share one number), or browsers keep serving stale files.

## Architecture

- `default-resume.js` — `window.DEFAULT_RESUME`, the made-up sample (Jordan Avery, `example.com` links). Loaded on first run and by Reset. Never put real personal data here; `my-resume.json` is git-ignored for that.
- `app.js` — one IIFE: state, editor, layout engine and pagination.
- `pdf-export.js` — `window.exportResumePdf(pageEls, meta)`: rebuilds the PDF with pdf-lib from the rendered DOM.
- `fonts/pdf-fonts.js` — `window.PDF_FONTS`, base64 Source Sans Pro TTFs for pdf-lib (embedded as JS so export works from `file://`, where `fetch` fails). The `.ttf` files are only its source; the `.otf` files are what the browser displays.
- `vendor/` — pdf-lib 1.17.1 and @pdf-lib/fontkit 1.1.1, vendored minified builds.

### State and migrations

State lives in localStorage under `resume-builder:v1`. `normalize()` in `app.js` upgrades old saved data step by step using `data.version` (currently 4) and deletes obsolete keys; the app saves on boot so migrations persist. When changing the data shape or a default that users may already have saved, add a new version step there and bump `version` in `default-resume.js`.

Data shape: `sections[]` (`kind: "text" | "entries"`, entries have title/dates/description/bullets) and `sidebar[]` — groups of items (`{text, url?}`). The `sidebar` key name is historical (there is no sidebar anymore; kept for saved-data compatibility). Each group has `place` (`header`, `top`, `start:<sectionId>`, `after:<sectionId>`) and `display` (`row` = one contact line with mini icons, `section` = heading + dotted inline list).

### Layout and pagination (all units in pt)

The preview is not laid out by normal browser flow. `buildUnits()` turns state into keep-together chunks; `breakLines()` breaks body text itself using canvas `measureText` (never at hyphens; word spaces may shrink up to 20%, applied via per-line `word-spacing`); `paginate()` places chunks onto absolutely positioned A4 pages (595.28×841.89pt) with a bottom limit of 811.89pt. Page 1's main column starts below the header. `PT = 4/3` converts pt to CSS px.

Fonts: `styles.css` uses `@font-face` `size-adjust` (106.9% regular, 105.9% semibold) plus ascent/descent overrides. `pdf-export.js` mirrors this with `SIZE_ADJUST` — keep the two in sync, along with `app.js` text measurement.

### PDF export

`exportResumePdf` walks the rendered pages and redraws everything with pdf-lib (no print dialog, so output is identical across Safari/Chrome/Firefox): text word by word with a trailing real space (keeps extracted text searchable for ATS), per-word character spacing to match the browser's kerned width, positions computed from element boxes plus canvas-measured offsets (Safari's range rects are pixel-snapped, so they aren't used), SVG icons via `drawSvgPath`, and link annotations. Any new visual element in the preview must also be handled here or it won't appear in the PDF.

Icons: section icons are filled paths in `ICONS`; contact-line icons are stroked paths on a 10×10 grid in `MINI`, picked by `iconFor()` from the URL (or link label for custom domains; `*.github.io` counts as a website, not code).

### Verifying changes

There's no test suite. Check that the preview still paginates to the expected page count (the status shows e.g. "2 pages · A4"), then download the PDF and compare it with the preview — in Safari/WebKit as well as Chrome, since text measurement differs between engines. `docs/example.pdf` and `docs/example-page*.png` (shown in the README) are exports of the sample; regenerate them if the sample's look changes.
