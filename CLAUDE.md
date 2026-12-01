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
    → PDF Generator module
    → Download
```

### Key Modules

- **`src/lib/tableSchema.ts`** - Zod schema defining input data structure (name, countryName, countryAlpha2Code, alternativeImage, committee, pronouns, mediaConsentStatus)
- **`src/lib/pdfCommon.ts`** - Shared PDF utilities (image fetching, text rendering, brand info)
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

### API Routes

- **`/api/img`** - Custom image upload/retrieval (SQLite storage with sharp resizing)
- **`/api/cdn/[...path]`** - Same-origin proxy for PNG/JPEG assets from the asset CDN (the CDN sends no CORS headers, but PDFs are generated in the browser). Only serves paths listed in the CDN's `manifest.json`; caches in memory

### Supported Brands

MUN-SH, MUNBW, DMUN, UN - logos come from the asset CDN (`PUBLIC_CDN_URL`, default `https://cdn.dmun.de/cdn/`, see its `manifest.json`). Paths live in `src/lib/cdn.ts` (`CDN_ASSETS`). Use `cdnUrl()` for `<img>`/`<link>` in the UI and `cdnProxyUrl()` + `embedPngOnce()` / `drawImageContained()` (from `pdfCommon.ts`) in PDF generators. Only the UN emblem is bundled (`static/logo/un-logo.png`)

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
- Warning threshold at 80+ rows for browser performance
