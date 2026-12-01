import { describe, it, expect, vi, afterEach, beforeEach } from 'vitest';
import { isHttpError } from '@sveltejs/kit';
import { createEvent } from '$lib/server/testing';

const MANIFEST = { assets: { 'logos/a.png': { v: '1' }, 'logos/b.jpg': { v: '2' } } };

let fetchMock: ReturnType<typeof vi.fn>;

beforeEach(() => {
	vi.resetModules();
	vi.spyOn(console, 'error').mockImplementation(() => {});
	fetchMock = vi.fn(async (url: string) => {
		if (url.endsWith('manifest.json')) return Response.json(MANIFEST);
		if (url.includes('logos/a.png?v=1')) return new Response(new Uint8Array([1, 2, 3]));
		return new Response('nope', { status: 500, statusText: 'Server Error' });
	});
	vi.stubGlobal('fetch', fetchMock);
});
afterEach(() => {
	vi.unstubAllGlobals();
	vi.restoreAllMocks();
});

async function get(path: string) {
	const { GET } = await import('./+server');
	return GET(createEvent({ params: { path } }));
}

async function status(promise: Response | Promise<Response>) {
	try {
		await promise;
	} catch (err) {
		if (isHttpError(err)) return err.status;
		throw err;
	}
	return 200;
}

describe('GET /api/cdn/[...path]', () => {
	it('proxies listed images with caching headers', async () => {
		const res = await get('logos/a.png');
		expect(res.headers.get('Content-Type')).toBe('image/png');
		expect(res.headers.get('Cache-Control')).toBe('public, max-age=3600');
		expect(res.headers.get('X-Content-Type-Options')).toBe('nosniff');
		expect(new Uint8Array(await res.arrayBuffer())).toEqual(new Uint8Array([1, 2, 3]));
	});

	it('caches manifest and assets', async () => {
		const { GET } = await import('./+server');
		await GET(createEvent({ params: { path: 'logos/a.png' } }));
		await GET(createEvent({ params: { path: 'logos/a.png' } }));
		expect(fetchMock).toHaveBeenCalledTimes(2);
	});

	it('returns 404 for other file types and unlisted assets', async () => {
		expect(await status(get('logos/a.svg'))).toBe(404);
		expect(await status(get('noext'))).toBe(404);
		expect(await status(get('logos/missing.png'))).toBe(404);
	});

	it('returns 502 when the CDN fails', async () => {
		expect(await status(get('logos/b.jpg'))).toBe(502);
	});

	it('returns 502 when the manifest cannot be loaded, and retries later', async () => {
		fetchMock.mockResolvedValueOnce(new Response('', { status: 503 }));
		const { GET } = await import('./+server');
		expect(await status(GET(createEvent({ params: { path: 'logos/a.png' } })))).toBe(502);
		expect(await status(GET(createEvent({ params: { path: 'logos/a.png' } })))).toBe(200);
	});
});
