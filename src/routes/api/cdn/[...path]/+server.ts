import { error } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { CDN_BASE_URL } from '$lib/cdn';

/**
 * Same-origin proxy for raster images on the asset CDN.
 *
 * PDFs are generated in the browser, which needs to `fetch()` logo bytes, but
 * the CDN does not send CORS headers. Only assets listed in the CDN's
 * `manifest.json` are served, and responses are cached in memory per version.
 */

interface Manifest {
	assets: Record<string, { v: string }>;
}

const MANIFEST_TTL_MS = 10 * 60 * 1000;
const CONTENT_TYPES: Record<string, string> = {
	png: 'image/png',
	jpg: 'image/jpeg',
	jpeg: 'image/jpeg'
};

let manifestCache: { fetchedAt: number; manifest: Promise<Manifest> } | undefined;

function getManifest(): Promise<Manifest> {
	if (!manifestCache || Date.now() - manifestCache.fetchedAt > MANIFEST_TTL_MS) {
		const manifest = fetch(`${CDN_BASE_URL}manifest.json`).then(async (res) => {
			if (!res.ok) throw new Error(`CDN manifest: ${res.status} ${res.statusText}`);
			return (await res.json()) as Manifest;
		});
		const entry = { fetchedAt: Date.now(), manifest };
		manifest.catch(() => {
			if (manifestCache === entry) manifestCache = undefined;
		});
		manifestCache = entry;
	}
	return manifestCache.manifest;
}

const assetCache = new Map<string, Promise<ArrayBuffer>>();

function getAsset(path: string, version: string): Promise<ArrayBuffer> {
	const key = `${path}?v=${version}`;
	let asset = assetCache.get(key);
	if (!asset) {
		asset = fetch(CDN_BASE_URL + key).then((res) => {
			if (!res.ok) throw new Error(`CDN asset ${path}: ${res.status} ${res.statusText}`);
			return res.arrayBuffer();
		});
		asset.catch(() => assetCache.delete(key));
		assetCache.set(key, asset);
	}
	return asset;
}

/** Runs `load`; a failure means the CDN is unreachable (502). */
async function fromCdn<T>(load: () => Promise<T>): Promise<T> {
	try {
		return await load();
	} catch (err) {
		console.error(err);
		error(502, 'CDN nicht erreichbar');
	}
}

export const GET: RequestHandler = async ({ params }) => {
	const path = params.path;
	const contentType = CONTENT_TYPES[path.split('.').pop()?.toLowerCase() ?? ''];
	if (!contentType) error(404, 'Not found');

	const manifest = await fromCdn(getManifest);
	const entry = manifest.assets[path];
	if (!entry) error(404, 'Not found');

	const bytes = await fromCdn(() => getAsset(path, entry.v));
	return new Response(bytes, {
		headers: {
			'Content-Type': contentType,
			'Cache-Control': 'public, max-age=3600',
			'X-Content-Type-Options': 'nosniff'
		}
	});
};
