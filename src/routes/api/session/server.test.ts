import { describe, it, expect, vi, afterEach } from 'vitest';
import { POST } from './+server';
import { createEvent, createTestDb } from '$lib/server/testing';
import { dbGet } from '$lib/server/db';

afterEach(() => vi.restoreAllMocks());

function post(body: string, headers: Record<string, string> = {}) {
	return new Request('http://localhost/api/session', { method: 'POST', body, headers });
}

describe('POST /api/session', () => {
	it('stores the session and returns its URL', async () => {
		const db = await createTestDb();
		const body = { name: 'Ada', countryAlpha2Code: 'de', extra: 1 };
		const res = await POST(createEvent({ request: post(JSON.stringify(body)), db }));
		expect(res.status).toBe(201);
		expect(res.headers.get('Content-Type')).toBe('application/json');
		const json = await res.json();
		expect(json.url).toBe(`http://localhost/?t=${json.token}`);
		expect(Date.parse(json.expiresAt) - Date.now()).toBeGreaterThan(14 * 60 * 1000);
		const row = await dbGet<{ data: string }>(db, 'SELECT data FROM sessions WHERE token = ?', [
			json.token
		]);
		expect(JSON.parse(row!.data)).toEqual(body);
	});

	it('uses forwarded protocol and host', async () => {
		const db = await createTestDb();
		const request = post('{"name":"Ada"}', {
			'x-forwarded-proto': 'https',
			'x-forwarded-host': 'badges.example'
		});
		const json = await (await POST(createEvent({ request, db }))).json();
		expect(json.url).toBe(`https://badges.example/?t=${json.token}`);
	});

	it('requires a name', async () => {
		const res = await POST(createEvent({ request: post('{}'), db: await createTestDb() }));
		expect(res.status).toBe(400);
		expect(await res.json()).toEqual({ error: 'Name is required' });
	});

	it('fails with 500 on invalid JSON', async () => {
		vi.spyOn(console, 'error').mockImplementation(() => {});
		const res = await POST(createEvent({ request: post('{'), db: await createTestDb() }));
		expect(res.status).toBe(500);
		expect(await res.json()).toEqual({ error: 'Failed to create session' });
	});
});
