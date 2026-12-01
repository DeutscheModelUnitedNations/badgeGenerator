import { describe, it, expect } from 'vitest';
import { load as pageLoad } from './+page.server';
import type { ImageListItem } from '$lib/types';

type LoadResult = { images: ImageListItem[]; sort: string; order: string };
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const load = (event: any) => pageLoad(event) as Promise<LoadResult>;
import { createEvent, createTestDb } from '$lib/server/testing';
import { dbRun } from '$lib/server/db';

async function dbWithImages() {
	const db = await createTestDb();
	for (const [title, size] of [
		['b', 1],
		['a', 3],
		['c', 2]
	] as const) {
		await dbRun(
			db,
			'INSERT INTO image (title, extension, image, createdAt, width, height, fileSize) VALUES (?, ?, ?, ?, ?, ?, ?)',
			[title, 'png', '', '2024', 4, 3, size]
		);
	}
	return db;
}

describe('image page load', () => {
	it('lists images by title by default', async () => {
		const result = await load(
			createEvent({ url: 'http://localhost/img', db: await dbWithImages() })
		);
		expect(result).toMatchObject({ sort: 'title', order: 'asc' });
		expect(result.images.map((i) => i.title)).toEqual(['a', 'b', 'c']);
		expect(result.images[0]).toEqual({
			title: 'a',
			extension: 'png',
			url: '/api/img/a',
			createdAt: '2024',
			width: 4,
			height: 3,
			fileSize: 3
		});
	});

	it('sorts by a known field and order', async () => {
		const url = 'http://localhost/img?sort=fileSize&order=desc';
		const result = await load(createEvent({ url, db: await dbWithImages() }));
		expect(result).toMatchObject({ sort: 'fileSize', order: 'desc' });
		expect(result.images.map((i) => i.title)).toEqual(['a', 'c', 'b']);
	});

	it('ignores unknown sort fields', async () => {
		const url = 'http://localhost/img?sort=image;DROP&order=up';
		const result = await load(createEvent({ url, db: await dbWithImages() }));
		expect(result).toMatchObject({ sort: 'title', order: 'up' });
		expect(result.images.map((i) => i.title)).toEqual(['a', 'b', 'c']);
	});
});
