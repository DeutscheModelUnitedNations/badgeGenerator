# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Development Commands

```bash
bun run dev          # Start development server with hot reload
bun run build        # Production build (runs prepareFlags.ts then vite build)
bun run check        # Type checking with svelte-check
bun run check:watch  # Type checking in watch mode
bun run format       # Format code with Prettier
bun run lint         # Check code formatting
bun run preview      # Preview production build
```

## Architecture Overview

This is a **MUN badge and placard PDF generator** built with SvelteKit 2 + Svelte 5. It generates printable name badges and placards from CSV or Excel data.

### Data Flow

```
Input (CSV/XLSX)
    → Start.svelte (data upload)
    → Zod validation (tableSchema.ts)
    → Preview.svelte (select PDF type + brand)
    → PDFPreviewer.svelte (orchestrates generation)
    → pdfWorkerClient.ts → pdf.worker.ts (Web Worker)
    → generatePDF.ts → PDF Generator module
    → Download
```

### Key Modules

- **`src/lib/tableSchema.ts`** - Zod schema defining input data structure (name, countryName, countryAlpha2Code, alternativeImage, committee, pronouns, mediaConsentStatus)
- **`src/lib/generatePDF.ts`** - Entry point: resolves data and dispatches to the generator for the PDF type
- **`src/lib/pdf.worker.ts`** / **`src/lib/pdfWorkerClient.ts`** - Runs `generatePDF` in a Web Worker (fresh worker per run, cancellable via `AbortSignal`) so the page stays responsive
- **`src/lib/generationEvents.ts`** - Rune-free `Warning`/`WarningType` and the `GenerationReporter` callbacks generators use for progress and warnings
- **`src/lib/pdfCommon.ts`** - Shared PDF utilities (per-document image/font embedding cache, vector barcodes, text rendering, brand info)
- **`src/lib/placardGeneration.ts`** - A4 placard generator (2-page design)
- **`src/lib/verticalBadgeGeneration.ts`** - 155.91 x 241mm lanyard badge
- **`src/lib/horizontalBadgeGeneration.ts`** - 241 x 155.91mm pin badge
- **`src/lib/stores/`** - Svelte 5 stores for progress tracking and validation warnings

### PDF Generator Pattern

Each generator uses async class lifecycle:
1. `constructor()` - Initialize
2. `initialize()` - Embed fonts, create page
3. `generateContent()` - Draw images, text, branding
4. `generate()` - Execute lifecycle, return page

Generators run inside a Web Worker, so they must not touch the DOM (`document`, canvas) or import Svelte stores (`*.svelte.ts`). Report progress/warnings through the `GenerationReporter` passed in; the UI forwards them to the stores.

Embed images with `embedImageOnce(pdfDoc, url)`, never `pdfDoc.embedPng/embedJpg` per page: pdf-lib compresses every embedded image during `save()`, so per-page embedding of the same logo/flag made `save()` freeze the browser and bloated the PDFs.

### API Routes

- **`/api/img`** - Custom image upload/retrieval (SQLite storage with sharp resizing)

### Supported Brands

MUN-SH, MUNBW, DMUN, UN - logos stored in `static/logo/color/` and `static/logo/watermark/`

### Modifying Data Fields

When adding, changing, or removing a data field (like `id`, `pronouns`, etc.), update these locations:

1. **`src/lib/tableSchema.ts`** - Zod schema defining field validation
2. **`src/routes/Start.svelte`** - Single entry form fields and state variables
3. **`src/routes/+page.svelte`** - URL search params parsing (if field should be URL-prefillable)
4. **`README.md`** - URL parameters documentation table
5. **PDF generators** (if field affects PDF output):
   - `src/lib/placardGeneration.ts`
   - `src/lib/verticalBadgeGeneration.ts`
   - `src/lib/horizontalBadgeGeneration.ts`

### Important Notes

- UI text is in German
- UI follows the DMUN Corporate Design via `@deutschemodelunitednations/corporate-identity` (v2): flat, square corners (radius 0 everywhere, see `src/app.css`), headings in DMUN-Blau (`text-primary`, `.dmun-h1/h2/h3`), the Akzentstreifen `.dmun-stripe` as the only rounded shape, no shadows/gradients/emoji. Icons are Font Awesome Pro Sharp (`fa-sharp fa-solid`) from cdn.dmun.de
- PDFs use the Hausschrift Outfit (`static/fonts/Outfit-*.ttf`); `loadCustomFonts()` falls back to Inter per page when text needs glyphs Outfit lacks (e.g. Cyrillic)
- Country flags from flag-icons library in `static/flags/`
- Custom images stored as base64 in SQLite (`db.sqlite`)
- Large-dataset notice shown at 300+ rows
