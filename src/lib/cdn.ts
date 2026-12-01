import { configPublic } from '../config/public';

const DEFAULT_CDN_URL = 'https://cdn.dmun.de/cdn/';

/** Base URL of the asset CDN (the directory containing `manifest.json`), always ending in `/`. */
export const CDN_BASE_URL = (configPublic.PUBLIC_CDN_URL || DEFAULT_CDN_URL).replace(/\/*$/, '/');

/**
 * Asset paths relative to the CDN base, as listed in its `manifest.json`.
 * PDF generation only supports PNG/JPEG; the UI may also use SVGs.
 */
export const CDN_ASSETS = {
	ui: {
		headerLogo: 'logos/dmun-lang-darkmode.svg',
		headerZweig: 'logos/dmun-zweig-halbtransparent.svg'
	},
	/** DMUN logo with wordmark, also used for the `dmun` alternative image */
	dmunLogo: 'logos/dmun.png',
	/** Colored logo shown on badges, per brand */
	brandLogo: {
		'MUN-SH': 'logos/mun-sh.png',
		MUNBW: 'logos/munbw.png',
		DMUN: 'logos/dmun.png'
	},
	/** Gray logo drawn faintly on placards, per brand */
	watermark: {
		'MUN-SH': 'logos/mun-sh-lorbeerkranz.png',
		MUNBW: 'logos/munbw-lorbeerkranz.png',
		DMUN: 'logos/dmun-zweig.png'
	},
	fontAwesomeCss: [
		'fontawesome-pro-6.7.2/css/fontawesome.min.css',
		'fontawesome-pro-6.7.2/css/sharp-solid.min.css',
		'fontawesome-pro-6.7.2/css/sharp-duotone-solid.min.css',
		'fontawesome-pro-6.7.2/css/brands.min.css'
	]
} as const;

/** Direct CDN URL, for `<img>`/`<link>` tags (no CORS needed). */
export function cdnUrl(path: string): string {
	return CDN_BASE_URL + path;
}

/**
 * Same-origin URL of a CDN asset, served through `/api/cdn`. Use this for
 * `fetch()` in the browser (e.g. embedding images into PDFs), as the CDN
 * does not send CORS headers.
 */
export function cdnProxyUrl(path: string): string {
	return `/api/cdn/${path}`;
}
