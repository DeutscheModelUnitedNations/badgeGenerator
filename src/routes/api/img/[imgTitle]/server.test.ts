import { describe, it, expect, vi, afterEach, beforeEach } from 'vitest';
import sharp from 'sharp';
import type { Database } from 'sqlite3';
import { DELETE, GET, PATCH, PUT } from './+server';
import { createEvent, createImage, createTestDb } from '$lib/server/testing';
import { dbGet, dbRun } from '$lib/server/db';

let db: Database;

beforeEach(async () => {
	vi.spyOn(console, 'info').mockImplementation(() => {});
	vi.spyOn(console, 'error').mockImplementation(() => {});
	db = await createTestDb();
});
afterEach(() => vi.restoreAllMocks());

async function insertImage(title: string, extension = 'png', withOriginal = true) {
	const processed = await createImage(1200, 900, extension === 'png' ? 'png' : 'jpeg');
	const original = await createImage(1600, 900);
	await dbRun(
		db,
		'INSERT INTO image (title, extension, image, createdAt, width, height, fileSize, originalImage) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
		[
			title,
			extension,
			processed.toString('base64'),
			'2024',
			1200,
			900,
			processed.length,
			withOriginal ? original.toString('base64') : null
		]
	);
	return processed;
}

const json = (method: string, body: unknown) =>
	new Request('http://localhost/api/img/x', { method, body: JSON.stringify(body) });

describe('GET /api/img/[imgTitle]', () => {
	it('serves the stored image', async () => {
		const processed = await insertImage('a b');
		const res = await GET(createEvent({ params: { imgTitle: 'a b' }, db }));
		expect(res.headers.get('Content-Type')).toBe('image/png');
		expect(res.headers.get('Content-Disposition')).toBe('inline; filename="a b.png"');
		expect(res.headers.get('Cache-Control')).toBe('public, max-age=31536000, immutable');
		expect(Buffer.from(await res.arrayBuffer())).toEqual(processed);
	});

	it('serves a 200px preview', async () => {
		await insertImage('a');
		const res = await GET(
			createEvent({ url: 'http://localhost/?preview', params: { imgTitle: 'a' }, db })
		);
		const meta = await sharp(Buffer.from(await res.arrayBuffer())).metadata();
		expect(meta.width).toBe(200);
	});

	it('returns 404 and 500', async () => {
		const missing = await GET(createEvent({ params: { imgTitle: 'x' }, db }));
		expect(missing.status).toBe(404);
		expect(await missing.text()).toBe('Image not found');
		await dbRun(db, 'DROP TABLE image');
		const broken = await GET(createEvent({ params: { imgTitle: 'x' }, db }));
		expect(broken.status).toBe(500);
		expect(await broken.text()).toBe('Database error');
	});
});

describe('DELETE /api/img/[imgTitle]', () => {
	it('deletes the image', async () => {
		await insertImage('a');
		const res = await DELETE(createEvent({ params: { imgTitle: 'a' }, db }));
		expect(res.status).toBe(200);
		expect(await res.text()).toBe('Image deleted');
		expect(await dbGet(db, 'SELECT 1 FROM image')).toBeUndefined();
	});

	it('returns 500 on database errors', async () => {
		await dbRun(db, 'DROP TABLE image');
		const res = await DELETE(createEvent({ params: { imgTitle: 'a' }, db }));
		expect(res.status).toBe(500);
	});
});

describe('PUT /api/img/[imgTitle]', () => {
	const put = (title: unknown, imgTitle = 'a') =>
		PUT(createEvent({ request: json('PUT', { title }), params: { imgTitle }, db }));

	it('renames the image', async () => {
		await insertImage('a');
		const res = await put('new name');
		expect(res.status).toBe(200);
		expect(await res.json()).toMatchObject({ title: 'new name', url: '/api/img/new%20name' });
		expect(await dbGet(db, 'SELECT title FROM image')).toEqual({ title: 'new name' });
	});

	it('validates the new title', async () => {
		await insertImage('a');
		await insertImage('b');
		expect((await put(undefined)).status).toBe(400);
		expect((await put(5)).status).toBe(400);
		const same = await put('a');
		expect(same.status).toBe(400);
		expect(await same.text()).toBe('New title is the same as old title');
		const taken = await put('b');
		expect(taken.status).toBe(409);
		expect(taken.headers.get('Content-Type')).toBe('text/plain');
	});

	it('returns 404 when the image does not exist', async () => {
		const res = await put('c', 'missing');
		expect(res.status).toBe(404);
		expect(await res.text()).toBe('Image not found after update');
	});

	it('returns 500 on database errors', async () => {
		await dbRun(db, 'DROP TABLE image');
		expect((await put('c')).status).toBe(500);
	});
});

describe('PATCH /api/img/[imgTitle]', () => {
	const settings = {
		fitMode: 'cover',
		zoom: 1,
		offsetX: 0,
		offsetY: 0,
		backgroundColor: '#00ff00'
	};
	const patch = (body: unknown, imgTitle = 'a') =>
		PATCH(createEvent({ request: json('PATCH', body), params: { imgTitle }, db }));

	async function storedImage(title = 'a') {
		const row = await dbGet<{ image: string; width: number; height: number; fileSize: number }>(
			db,
			'SELECT image, width, height, fileSize FROM image WHERE title = ?',
			[title]
		);
		return { row: row!, buffer: Buffer.from(row!.image, 'base64') };
	}

	it.each([0.5, 1, 1.5])('re-renders zoom %s at 1200x900', async (zoom) => {
		await insertImage('a');
		const res = await patch({ ...settings, zoom, offsetX: 50 });
		expect(res.status).toBe(200);
		const { row, buffer } = await storedImage();
		expect(await sharp(buffer).metadata()).toMatchObject({ width: 1200, height: 900 });
		expect(row).toMatchObject({ width: 1200, height: 900, fileSize: buffer.length });
		expect(await res.json()).toMatchObject({ title: 'a', width: 1200, height: 900 });
	});

	it('pads zoomed-out images with the background color, keeping JPEG as JPEG', async () => {
		await insertImage('a', 'jpeg');
		await patch({ ...settings, zoom: 0.5 });
		const { buffer } = await storedImage();
		const meta = await sharp(buffer).metadata();
		expect(meta.format).toBe('jpeg');
		const { data } = await sharp(buffer).raw().toBuffer({ resolveWithObject: true });
		// JPEG is lossy: the corner is (nearly) the green background
		expect(data[0]).toBeLessThan(5);
		expect(data[1]).toBeGreaterThan(250);
		expect(data[2]).toBeLessThan(5);
	});

	it('falls back to the processed image without an original', async () => {
		await insertImage('a', 'png', false);
		expect((await patch({ ...settings, zoom: 2 })).status).toBe(200);
	});

	it('rejects invalid settings', async () => {
		const res = await patch({ ...settings, zoom: 3 });
		expect(res.status).toBe(400);
		expect(await res.text()).toBe('Invalid zoom (must be 0.5-2.0)');
	});

	it('returns 404 for missing images', async () => {
		const res = await patch(settings, 'missing');
		expect(res.status).toBe(404);
		expect(await res.text()).toBe('Image not found');
	});

	it('returns 404 if the image vanished during the update', async () => {
		await insertImage('a');
		await dbRun(db, 'CREATE TRIGGER gone AFTER UPDATE ON image BEGIN DELETE FROM image; END');
		const res = await patch(settings);
		expect(res.status).toBe(404);
		expect(await res.text()).toBe('Image not found after update');
	});

	it('returns 500 when the image cannot be processed', async () => {
		await dbRun(db, 'INSERT INTO image (title, extension, image) VALUES (?, ?, ?)', [
			'a',
			'png',
			'AAAA'
		]);
		const res = await patch(settings);
		expect(res.status).toBe(500);
		expect(await res.text()).toBe('Error processing image');
	});
});
