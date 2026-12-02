# Badge and Placard Generator

A web-based tool for generating printable name badges and placards for Model United Nations (MUN) conferences. Load a participant list (Excel, CSV or cells pasted from a spreadsheet), check it, pick a design with a live preview, and download print-ready PDFs.

## Features

- **Four products, generated in one go** (several at once, downloadable as ZIP)
  - Horizontal badge (85mm × 55mm) — for pinning
  - Vertical badge (55mm × 85mm) — for lanyards
  - Placard (A4 landscape) — table display with fold line
  - Flag (73mm × 55mm) — edge-to-edge flag or image
- **A4 sheet layout**: badges and flags can be arranged on A4 sheets with cut marks (10 per sheet)
- **Guided four-step flow**: Daten → Prüfen → Gestalten → Herunterladen
  - Drag & drop Excel/CSV, or paste cells copied from Excel / Google Sheets
  - Column mapping with automatic suggestions (German and English headers, separate first/last name columns), remembered per header set
  - Country codes are derived from country names ("Frankreich" → FR)
  - Editable review table with inline errors, search, committee filter, row selection (e.g. reprint single badges), undo and CSV export of the corrected data
  - Live preview of any row, including a "longest name" check
  - Print hints and clickable generation warnings that jump back to the affected row
  - The dataset survives a page reload (session storage); design settings are remembered
- **Built-in customization**
  - Country flags from ISO alpha-2 codes
  - Custom images via image library
  - Media consent indicators
  - Optional barcode generation from ID field
- **External integration** via token-based session API

---

## For Users

### Input Data Format

Column names don't need to match exactly: after uploading you can assign each column, and common German and English headers (`Name`, `Vorname`/`Nachname`, `Land`, `Delegation`, `Ländercode`, `Gremium`, `Ausschuss`, `Pronomen`, …) are recognised automatically. The canonical column names are:

| Column               | Required | Description                                                                    |
| -------------------- | -------- | ------------------------------------------------------------------------------ |
| `name`               | Yes*     | Person's full name                                                             |
| `countryName`        | No       | Display name (e.g., "Deutschland", "France"); filled in from the code if empty |
| `countryAlpha2Code`  | No*      | ISO 3166-1 alpha-2 code (e.g., "DE", "FR") or "UN"                             |
| `alternativeImage`   | No*      | Custom image name from the image library                                       |
| `committee`          | No       | Committee name (shown in parentheses after name)                               |
| `pronouns`           | No       | Pronouns (e.g., "sie/ihr", "he/him")                                           |
| `id`                 | No       | ID number (generates barcode on vertical badges)                               |
| `mediaConsentStatus` | No       | `NOT_SET`, `NOT_ALLOWED`, `PARTIALLY_ALLOWED`, `ALLOWED_ALL`                   |

*Each row needs `name` or `committee`, and either `countryAlpha2Code` or `alternativeImage` (with `countryName`). Problems are shown per cell in the review step and can be fixed there.

### External Integration

To link users from your application to the badge generator with pre-filled data, use the token-based session API. This approach protects PII by using short-lived opaque tokens instead of exposing data in URL parameters.

#### HTML Form (Recommended)

The simplest integration method — no JavaScript required:

```html
<form action="https://your-instance.example.com/api/session/create" method="POST">
	<input type="hidden" name="name" value="Max Mustermann" />
	<input type="hidden" name="countryName" value="Deutschland" />
	<input type="hidden" name="countryAlpha2Code" value="DE" />
	<input type="hidden" name="committee" value="Generalversammlung" />
	<input type="hidden" name="pronouns" value="er/ihm" />
	<input type="hidden" name="id" value="12345" />
	<input type="hidden" name="mediaConsentStatus" value="ALLOWED_ALL" />
	<button type="submit">Badge erstellen</button>
</form>
```

The form POST creates a session and redirects the user to `/?t={token}` with the form pre-filled.

#### JSON API (for JavaScript apps)

For applications that need programmatic access:

```javascript
async function openBadgeGenerator(userData) {
	const response = await fetch('https://your-instance.example.com/api/session', {
		method: 'POST',
		headers: { 'Content-Type': 'application/json' },
		body: JSON.stringify(userData)
	});
	const { token, url } = await response.json();
	window.location.href = url;
}
```

#### Token Expiry

Session tokens expire after 15 minutes for privacy protection. Users will see a warning if they try to use an expired link.

---

## For Developers

### Prerequisites

- [Bun](https://bun.sh/) runtime (v1.0+)
- Node.js 18+ (optional, for npm compatibility)

### Quick Start

```bash
git clone <repository-url>
cd badge-generator
bun install
bun run dev
```

The development server will start at `http://localhost:5173`.

### Available Commands

| Command               | Description                                             |
| --------------------- | ------------------------------------------------------- |
| `bun run dev`         | Start development server with hot reload                |
| `bun run build`       | Production build (runs prepareFlags.ts then vite build) |
| `bun run check`       | Type checking with svelte-check                         |
| `bun run check:watch` | Type checking in watch mode                             |
| `bun run format`      | Format code with Prettier                               |
| `bun run lint`        | Check code formatting                                   |
| `bun run preview`     | Preview production build                                |

### Environment Variables

| Variable         | Description                                                                                 | Default                    |
| ---------------- | ------------------------------------------------------------------------------------------- | -------------------------- |
| `HOST`           | Server host                                                                                 | `0.0.0.0`                  |
| `PORT`           | Server port                                                                                 | `3000`                     |
| `ORIGIN`         | Full origin URL for CORS                                                                    | —                          |
| `DATA_DIR`       | Directory for SQLite database                                                               | `./`                       |
| `PUBLIC_CDN_URL` | Asset CDN base URL (the directory containing `manifest.json`), used for logos and UI images | `https://cdn.dmun.de/cdn/` |

Logos are not bundled; they are loaded from the asset CDN at runtime (see [Logos and the Asset CDN](#logos-and-the-asset-cdn)).

For production deployments behind a reverse proxy, configure your adapter settings for proper header handling.

### Docker Deployment

Build the image:

```bash
docker build -t badges:latest \
  --build-arg VERSION=$(git describe --tags --always) \
  --build-arg SHA=$(git rev-parse --short HEAD) \
  .
```

Run the container:

```bash
docker run -d \
  -p 3000:3000 \
  -v badges-data:/app/data \
  -e ORIGIN=https://badges.yourdomain.com \
  -e PUBLIC_CDN_URL=https://cdn.dmun.de/cdn/ \
  badges:latest
```

The `/app/data` volume persists the SQLite database for custom images.

---

## Customization Guide

This section explains how to fork and adapt the project for your own organization.

### Logos and the Asset CDN

All logos come from an asset CDN configured via `PUBLIC_CDN_URL`. The CDN must serve a `manifest.json` that lists its files under `assets` (path → `{ "v": "<version hash>" }`). Asset paths used by the app are collected in `src/lib/cdn.ts` (`CDN_ASSETS`).

- **UI** (`<img>`, stylesheets) loads assets directly from the CDN via `cdnUrl(path)`.
- **PDF generation** runs in the browser and needs the image bytes, so it fetches PNG/JPEG assets through the same-origin proxy `/api/cdn/<path>` (`cdnProxyUrl(path)`). The proxy only serves assets listed in the manifest, appends `?v=` to bypass stale caches, and caches responses in memory. This is needed because the CDN does not send CORS headers.

The server therefore needs outbound access to the CDN. Only the UN emblem (`static/logo/un-logo.png`) is bundled, as it is not on the CDN.

### Adding a New Brand

Follow these steps to add your organization's branding:

#### 1. Add Logo Files

Upload a colored logo and a gray watermark (PNG, transparent background) to your asset CDN and register their paths in `src/lib/cdn.ts`:

```typescript
brandLogo: { /* ... */ 'YOUR-BRAND': 'logos/your-brand.png' },
watermark: { /* ... */ 'YOUR-BRAND': 'logos/your-brand-watermark.png' }
```

Logos are scaled to fit their slot with their aspect ratio preserved.

#### 2. Update the Brand Type

Edit `src/lib/types.ts` and add your brand to the union type:

```typescript
export type Brand = 'MUN-SH' | 'MUNBW' | 'DMUN' | 'UN' | 'YOUR-BRAND';
```

#### 3. Configure Brand Info

Edit `src/lib/pdfCommon.ts` and add a case to the `getBrandInfo` function:

```typescript
case 'YOUR-BRAND':
  brandLogo = cdnProxyUrl(CDN_ASSETS.brandLogo['YOUR-BRAND']);
  primaryColor = '#FF5500';  // Your brand color (hex)
  conferenceName = `Your Conference ${new Date().getFullYear()}`;
  break;
```

#### 4. Watermark (for Placards)

Placards pick the watermark from `CDN_ASSETS.watermark[brand]` (step 1); brands without an entry get no watermark.

#### 5. Add it to the brand picker

Add an entry to `BRANDS` in `src/lib/ui/products.ts`:

```typescript
export const BRANDS = [
	// …
	{ value: 'YOUR-BRAND', title: 'Your Brand', subtitle: 'Your Conference' }
];
```

The picker shows the logo from `CDN_ASSETS.brandLogo[brand]`.

### Removing DMUN-Specific Elements

If you want to remove Deutsche Model United Nations branding entirely:

1. **Remove unwanted brands** from `src/lib/types.ts` (Brand type) and related switch statements
2. **Remove the hardcoded DMUN logo** on vertical badges:
   - In `src/lib/verticalBadgeGeneration.ts`, remove the block that draws `CDN_ASSETS.dmunLogo` at the bottom of badges
3. **Update the default brand** in `DEFAULT_DESIGN` (`src/lib/ui/designSettings.ts`)
4. **Point `PUBLIC_CDN_URL` to your own CDN** and update the paths in `src/lib/cdn.ts` (including the header logos in `src/routes/+layout.svelte`)

### Changing UI Language

The user interface is written in German. To translate:

1. Search for German text strings in `src/routes/` components
2. Replace with your preferred language
3. Update validation messages in `src/lib/tableSchema.ts`

Key files with translatable strings:

- `src/lib/components/wizard/` — the four steps of the generator
- `src/lib/ui/rowValidation.ts` — validation messages in the review step
- `src/lib/ui/products.ts` — product descriptions and print hints
- `src/lib/tableSchema.ts` — schema validation messages
- `src/lib/pdfCommon.ts` — warning messages

---

## Architecture Overview

```
Input (XLSX/CSV/pasted cells)
    → DataStep (parse + column mapping: spreadsheet.ts, columnMapping.ts)
    → ReviewStep (editable table, row validation: rowValidation.ts)
    → DesignStep (products, brand, print options, live preview)
    → DownloadStep (one Web Worker run per product → generatePDF.ts → generator, optional A4 imposition)
    → Download (single PDFs or ZIP)
```

### Key Modules

| Module                                 | Purpose                                                            |
| -------------------------------------- | ------------------------------------------------------------------ |
| `src/lib/tableSchema.ts`               | Zod schema for input data validation                               |
| `src/lib/pdfCommon.ts`                 | Shared PDF utilities and brand configuration                       |
| `src/lib/placardGeneration.ts`         | A4 placard generator (2-sided design)                              |
| `src/lib/verticalBadgeGeneration.ts`   | 55mm × 85mm lanyard badge                                          |
| `src/lib/horizontalBadgeGeneration.ts` | 85mm × 55mm pin badge                                              |
| `src/lib/stores/wizard.svelte.ts`      | State of the four-step flow (dataset, validation, design settings) |
| `src/lib/components/wizard/`           | The step components                                                |
| `src/lib/imposition.ts`                | Arranges badge/flag pages on A4 sheets with cut marks              |
| `src/lib/cdn.ts`                       | Asset CDN configuration and logo paths                             |
| `src/routes/api/img/`                  | Custom image upload/retrieval API                                  |
| `src/routes/api/cdn/`                  | Same-origin proxy for CDN images used in PDFs                      |

For detailed developer documentation, see `CLAUDE.md`.

---

## FAQ

### Why does the project not supply an arm64 image?

SQLite needs to be compiled from source on arm64 systems. Since we don't deploy on arm64 systems yet, we took the easy way out and built the image for amd64 systems only. Please open an issue if you need an arm64 image.

### How do I add my own organization's branding?

See the [Customization Guide](#customization-guide) above for step-by-step instructions on adding new brands, including logo files, type definitions, and UI elements.

### Can I remove unused brands?

Yes. Remove the brand from the `Brand` type in `src/lib/types.ts`, delete the corresponding cases from switch statements in `pdfCommon.ts` and `placardGeneration.ts`, remove its entry from `BRANDS` in `src/lib/ui/products.ts`, and delete the unused logo files from `static/logo/`.

### How do I deploy behind a reverse proxy?

Configure your proxy to forward the appropriate headers (X-Forwarded-Host, X-Forwarded-Proto) and set the `ORIGIN` environment variable to your public URL.

---

## Contributing

Contributions are welcome. Please open an issue or submit a pull request with improvements. Feel free to reach out to the maintainers for any questions or concerns.

---

## License

This project is licensed under the [MIT License](LICENSE).
