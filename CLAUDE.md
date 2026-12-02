# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Development Commands

```bash
bun run dev          # Start development server with hot reload
bun run build        # Production build (runs prepareFlags.ts then vite build)
bun run check        # Type checking with svelte-check
bun run check:watch  # Type checking in watch mode
bun run test         # Unit/component tests (vitest)
bun run test:coverage # Tests + coverage/coverage-final.json (used by fallow)
bun run format       # Format code with Prettier
bun run lint         # Prettier check + ESLint (same as CI)
bun run lint:fix     # Prettier write + ESLint --fix
bun run preview      # Preview production build
bun run fallow       # Full fallow analysis (dead code, duplication, health)
bun run fallow:audit # Gate only what this branch changed (same as CI + pre-push)
```

## Architecture Overview

This is a **MUN badge and placard PDF generator** built with SvelteKit 2 + Svelte 5. It generates printable name badges and placards from CSV or Excel data.

### Data Flow

The page (`src/routes/+page.svelte`) is a four-step wizard whose state lives in `WizardState` (`src/lib/stores/wizard.svelte.ts`); the steps are in `src/lib/components/wizard/`:

```
Daten:          DataStep — file drop / paste / single entry / example
                  → spreadsheet.ts (RawSheet) → columnMapping.ts (guess + ColumnMapper, remembered in localStorage)
Prüfen:         ReviewStep — editable table, rowValidation.ts issues per cell, row selection
Gestalten:      DesignStep — products (multi-select), brand, print options, LivePreview (pdf.js canvas)
Herunterladen:  DownloadStep — one pdfWorkerClient.ts → pdf.worker.ts run per product
                  → generatePDF.ts → generator (+ imposition.ts for the A4 sheet layout) → PDF / ZIP
```

The dataset is kept in sessionStorage (`sessionStore.ts`), the design settings in localStorage (`designSettings.ts`). Generation warnings carry the row position in `path[0]`; `generationJob.ts` maps it back to the dataset row so the user can jump there.

### Key Modules

- **`src/lib/tableSchema.ts`** - Zod schema defining input data structure (name, countryName, countryAlpha2Code, alternativeImage, committee, pronouns, mediaConsentStatus)
- **`src/lib/generatePDF.ts`** - Entry point: resolves data and dispatches to the generator for the PDF type
- **`src/lib/pdf.worker.ts`** / **`src/lib/pdfWorkerClient.ts`** - Runs `generatePDF` in a Web Worker (fresh worker per run, cancellable via `AbortSignal`) so the page stays responsive
- **`src/lib/generationEvents.ts`** - Rune-free `Warning`/`WarningType` and the `GenerationReporter` callbacks generators use for progress and warnings
- **`src/lib/pdfCommon.ts`** - Shared PDF utilities (per-document image/font embedding cache, vector barcodes, text rendering, brand info)
- **`src/lib/placardGeneration.ts`** - A4 placard generator (2-page design)
- **`src/lib/verticalBadgeGeneration.ts`** - 155.91 x 241mm lanyard badge
- **`src/lib/horizontalBadgeGeneration.ts`** - 241 x 155.91mm pin badge
- **`src/lib/pdfPageGenerator.ts`** / **`src/lib/badgeGenerator.ts`** - Shared base classes (`RowPageGenerator`, `TextPageGenerator`, `BadgeGenerator`) and `generateRowPages()` that every generator extends
- **`src/lib/server/`** - Server-only helpers: promisified sqlite (`db.ts`), sessions, image queries/rendering, CORS handle
- **`src/lib/ui/`** - Plain TS logic used by the Svelte components (spreadsheet parsing, column mapping, row validation, dataset helpers, products/print hints, ZIP writer, pdf.js preview rendering, country search, single-entry form, image API)
- **`src/lib/stores/wizard.svelte.ts`** - `WizardState`: step, dataset rows, derived validation, design settings, placard template
- **`src/lib/imposition.ts`** - Places equally sized pages on A4 sheets with cut marks (embeds pages in the same document, so images are not duplicated)

### PDF Generator Pattern

Each generator uses async class lifecycle:

1. `constructor()` - Initialize
2. `initialize()` - Embed fonts, create page
3. `generateContent()` - Draw images, text, branding
4. `generate()` - Execute lifecycle, return page

Generators run inside a Web Worker, so they must not touch the DOM (`document`, canvas) or import Svelte stores (`*.svelte.ts`). Report progress/warnings through the `GenerationReporter` passed in; the UI forwards them to the stores.

Embed images with `embedImageOnce(pdfDoc, url)`, never `pdfDoc.embedPng/embedJpg` per page: pdf-lib compresses every embedded image during `save()`, so per-page embedding of the same logo/flag made `save()` freeze the browser and bloated the PDFs.

### Code Quality Gate

[fallow](https://fallow.tools) (config: `.fallowrc.json`) runs `fallow audit` as a lefthook pre-push hook (`lefthook.yml`, installed by `bun install`) and in CI (`.github/workflows/fallow.yml`). The audit uses `--gate new-only`, so only findings introduced by the branch fail; pre-existing findings are reported as context. Complexity (CRAP) scores use measured test coverage, so run `bun run test:coverage` before `fallow`/`fallow audit`; the hook and CI do this.

### Formatting & Linting

Prettier (`.prettierrc`) and ESLint (flat config `eslint.config.js`: typescript-eslint + eslint-plugin-svelte, Prettier-compatible) run on staged files in a lefthook pre-commit hook (Prettier fixes and re-stages) and on the whole repo in CI (`.github/workflows/lint.yml`).

### Tests

vitest, configured in `vite.config.ts` with two projects: `*.svelte.test.ts` run in jsdom with `@testing-library/svelte` (client), all other `*.test.ts` run in node (server/lib). Tests live next to the code they test.

### API Routes

- **`/api/img`** - Custom image upload/retrieval (SQLite storage with sharp resizing)
- **`/api/cdn/[...path]`** - Same-origin proxy for PNG/JPEG assets from the asset CDN (the CDN sends no CORS headers, but PDFs are generated in the browser). Only serves paths listed in the CDN's `manifest.json`; caches in memory

### Supported Brands

MUN-SH, MUNBW, DMUN, UN - logos come from the asset CDN (`PUBLIC_CDN_URL`, default `https://cdn.dmun.de/cdn/`, see its `manifest.json`). Paths live in `src/lib/cdnAssets.ts` (`CDN_ASSETS`, re-exported by `src/lib/cdn.ts`). Use `cdnUrl()` from `cdn.ts` for `<img>`/`<link>` in the UI and `cdnProxyUrl()` + `embedImageOnce()` / `drawImageContained()` (from `pdfCommon.ts`) in PDF generators. Generators must import from `cdnAssets.ts`, not `cdn.ts`: `cdn.ts` reads `$env`, which is unavailable in the PDF worker. Only the UN emblem is bundled (`static/logo/un-logo.png`)

### Modifying Data Fields

When adding, changing, or removing a data field (like `id`, `pronouns`, etc.), update these locations:

1. **`src/lib/tableSchema.ts`** - Zod schema defining field validation
2. **`src/lib/ui/fields.ts`** - Field label and header aliases for the column mapping; **`src/lib/ui/rowValidation.ts`** for review-step checks
3. **`src/lib/components/wizard/ReviewRow.svelte`** - Column in the review table
4. **`src/lib/components/SingleEntryFormFields.svelte`** / **`src/lib/ui/singleEntry.ts`** - Single entry form (also used to add/edit rows)
5. **`src/routes/+page.svelte`** - Session data prefill (if field should be prefillable via link)
6. **`README.md`** - Input data documentation table
7. **PDF generators** (if field affects PDF output):
   - `src/lib/placardGeneration.ts`
   - `src/lib/verticalBadgeGeneration.ts`
   - `src/lib/horizontalBadgeGeneration.ts`

### Important Notes

- UI text is in German
- UI follows the DMUN Corporate Design via `@deutschemodelunitednations/corporate-identity` (v2): flat, square corners (radius 0 everywhere, see `src/app.css`), headings in DMUN-Blau (`text-primary`, `.dmun-h1/h2/h3`), the Akzentstreifen `.dmun-stripe` as the only rounded shape, no shadows/gradients/emoji. Icons are Phosphor Duotone (`<i class="ph-duotone ph-…">`) from the bundled `@phosphor-icons/web` package (imported in `src/routes/+layout.svelte`); only the GitHub brand logo uses `ph-fill`
- PDFs use the Hausschrift Outfit (`static/fonts/Outfit-*.ttf`); `loadCustomFonts()` falls back to Inter per page when text needs glyphs Outfit lacks (e.g. Cyrillic)
- Country flags from flag-icons library in `static/flags/`
- Custom images stored as base64 in SQLite (`db.sqlite`)
- Large-dataset notice shown at 300+ rows (download step)
