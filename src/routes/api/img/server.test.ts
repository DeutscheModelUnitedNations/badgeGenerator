import { describe, it, expect, vi, afterEach } from 'vitest';
import sharp from 'sharp';
import { GET, POST } from './+server';
import { createEvent, createImage, createTestDb } from '$lib/server/testing';
import { dbGet, dbRun } from '$lib/server/db';

afterEach(() => vi.restoreAllMocks());

function upload(body: BodyInit, headers: Record<string, string>) {
	return new Request('http://localhost/api/img', { method: 'POST', body, headers });
}
const HEADERS = { 'X-Image-Title': 'my flag', 'X-Image-Extension': 'png' };

describe('GET /api/img', () => {
	it('lists the images sorted by title', async () => {
		const db = await createTestDb();
		for (const title of ['b', 'a']) {
			await dbRun(db, 'INSERT INTO image (title, extension, image) VALUES (?, ?, ?)', [
				title,
				'png',
				''
			]);
		}
		const res = await GET(createEvent({ db }));
		expect(res.headers.get('Content-Type')).toBe('application/json');
		expect((await res.json()).map((i: { title: string }) => i.title)).toEqual(['a', 'b']);
	});

	it('returns 500 on database errors', async () => {
		vi.spyOn(console, 'error').mockImplementation(() => {});
		const db = await createTestDb();
		await dbRun(db, 'DROP TABLE image');
		const res = await GET(createEvent({ db }));
		expect(res.status).toBe(500);
		expect(await res.text()).toBe('Failed to fetch images');
	});
});

describe('POST /api/img', () => {
	it('stores the image fitted into 1200x900 and keeps the original', async () => {
		vi.spyOn(console, 'info').mockImplementation(() => {});
		const db = await createTestDb();
		const original = await createImage(400, 100);
		const res = await POST(createEvent({ request: upload(new Uint8Array(original), HEADERS), db }));
		expect(res.status).toBe(201);
		expect(res.headers.get('Location')).toBe('/api/img/my%20flag');
		const json = await res.json();
		expect(json).toMatchObject({
			title: 'my flag',
			extension: 'png',
			url: '/api/img/my%20flag',
			width: 1200,
			height: 900
		});
		const row = await dbGet<{ image: string; originalImage: string; fileSize: number }>(
			db,
			'SELECT image, originalImage, fileSize FROM image WHERE title = ?',
			['my flag']
		);
		expect(Buffer.from(row!.originalImage, 'base64')).toEqual(original);
		const stored = Buffer.from(row!.image, 'base64');
		expect(stored.length).toBe(json.fileSize);
		expect(await sharp(stored).metadata()).toMatchObject({ width: 1200, height: 900 });
	});

	it('requires title and extension headers', async () => {
		vi.spyOn(console, 'info').mockImplementation(() => {});
		const res = await POST(
			createEvent({ request: upload('x', { 'X-Image-Title': 't' }), db: await createTestDb() })
		);
		expect(res.status).toBe(400);
		expect(res.headers.get('Content-Type')).toBe('text/plain');
	});

	it('rejects files over 10MB', async () => {
		vi.spyOn(console, 'info').mockImplementation(() => {});
		const big = new Uint8Array(10 * 1024 * 1024 + 1);
		const res = await POST(
			createEvent({ request: upload(big, HEADERS), db: await createTestDb() })
		);
		expect(res.status).toBe(413);
	});

	it('returns 500 for data that is not an image', async () => {
		vi.spyOn(console, 'info').mockImplementation(() => {});
		vi.spyOn(console, 'error').mockImplementation(() => {});
		const res = await POST(
			createEvent({ request: upload('nope', HEADERS), db: await createTestDb() })
		);
		expect(res.status).toBe(500);
		expect(await res.text()).toBe('Failed to process image');
	});
});
