import { describe, it, expect, vi, afterEach } from 'vitest';
import { isRedirect } from '@sveltejs/kit';
import { POST } from './+server';
import { createEvent, createTestDb } from '$lib/server/testing';
import { dbGet } from '$lib/server/db';

afterEach(() => vi.restoreAllMocks());

const URL_ = 'http://localhost/api/session/create';

async function storedData(db: Awaited<ReturnType<typeof createTestDb>>, token: string) {
	const row = await dbGet<{ data: string }>(db, 'SELECT data FROM sessions WHERE token = ?', [
		token
	]);
	return JSON.parse(row!.data);
}

describe('POST /api/session/create', () => {
	it('answers JSON requests with token and URL, keeping only known fields', async () => {
		const db = await createTestDb();
		const request = new Request(URL_, {
			method: 'POST',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify({ name: 'Ada', committee: '', pronouns: 'she/her', extra: 'x' })
		});
		const res = await POST(createEvent({ url: URL_, request, db }));
		expect(res.status).toBe(201);
		const json = await res.json();
		expect(json.url).toBe(`http://localhost/?t=${json.token}`);
		expect(await storedData(db, json.token)).toEqual({ name: 'Ada', pronouns: 'she/her' });
	});

	it('redirects form submissions to the page', async () => {
		const db = await createTestDb();
		const body = new URLSearchParams({ name: 'Ada', countryAlpha2Code: 'fr', id: '' });
		const request = new Request(URL_, { method: 'POST', body });
		let thrown: unknown;
		try {
			await POST(createEvent({ url: URL_, request, db }));
		} catch (err) {
			thrown = err;
		}
		if (!isRedirect(thrown)) throw new Error('expected a redirect');
		expect(thrown.status).toBe(302);
		const token = new URL(thrown.location).searchParams.get('t')!;
		expect(thrown.location).toBe(`http://localhost/?t=${token}`);
		expect(await storedData(db, token)).toEqual({ name: 'Ada', countryAlpha2Code: 'fr' });
	});

	it('requires a name', async () => {
		const request = new Request(URL_, { method: 'POST', body: new URLSearchParams({}) });
		const res = await POST(createEvent({ url: URL_, request, db: await createTestDb() }));
		expect(res.status).toBe(400);
		expect(await res.text()).toBe('Name is required');
	});

	it('fails with 500 on unreadable bodies', async () => {
		vi.spyOn(console, 'error').mockImplementation(() => {});
		const request = new Request(URL_, {
			method: 'POST',
			headers: { 'content-type': 'application/json' },
			body: '{'
		});
		const res = await POST(createEvent({ url: URL_, request, db: await createTestDb() }));
		expect(res.status).toBe(500);
		expect(res.headers.get('Content-Type')).toBe('text/plain');
		expect(await res.text()).toBe('Failed to create session');
	});
});
