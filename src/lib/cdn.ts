import { configPublic } from '../config/public';

export { CDN_ASSETS, cdnProxyUrl } from './cdnAssets';

const DEFAULT_CDN_URL = 'https://cdn.dmun.de/cdn/';

/** Base URL of the asset CDN (the directory containing `manifest.json`), always ending in `/`. */
export const CDN_BASE_URL = (configPublic.PUBLIC_CDN_URL || DEFAULT_CDN_URL).replace(/\/*$/, '/');

/** Direct CDN URL, for `<img>`/`<link>` tags (no CORS needed). */
export function cdnUrl(path: string): string {
	return CDN_BASE_URL + path;
}
