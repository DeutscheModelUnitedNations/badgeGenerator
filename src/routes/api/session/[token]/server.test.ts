import { describe, it, expect, vi, afterEach } from 'vitest';
import type { Database } from 'sqlite3';
import { GET } from './+server';
import { createEvent, createTestDb } from '$lib/server/testing';
import { dbGet, dbRun } from '$lib/server/db';

afterEach(() => vi.restoreAllMocks());

async function insert(db: Database, token: string, expiresAt: number) {
	await dbRun(db, 'INSERT INTO sessions VALUES (?, ?, ?, ?)', [
		token,
		'{"name":"Ada"}',
		0,
		expiresAt
	]);
}

describe('GET /api/session/[token]', () => {
	it('returns the session data', async () => {
		const db = await createTestDb();
		await insert(db, 'abc', Date.now() + 60_000);
		const res = await GET(createEvent({ params: { token: 'abc' }, db }));
		expect(res.status).toBe(200);
		expect(await res.json()).toEqual({ name: 'Ada' });
	});

	it('returns 404 for unknown tokens', async () => {
		const res = await GET(createEvent({ params: { token: 'x' }, db: await createTestDb() }));
		expect(res.status).toBe(404);
		expect(await res.json()).toEqual({ error: 'Session not found' });
	});

	it('returns 410 for and deletes expired sessions', async () => {
		const db = await createTestDb();
		await insert(db, 'old', Date.now() - 1);
		const res = await GET(createEvent({ params: { token: 'old' }, db }));
		expect(res.status).toBe(410);
		expect(await res.json()).toEqual({ error: 'Session expired' });
		await vi.waitFor(async () =>
			expect(await dbGet(db, 'SELECT 1 FROM sessions WHERE token = ?', ['old'])).toBeUndefined()
		);
	});

	it('returns 500 on database errors', async () => {
		vi.spyOn(console, 'error').mockImplementation(() => {});
		const db = await createTestDb();
		await dbRun(db, 'DROP TABLE sessions');
		const res = await GET(createEvent({ params: { token: 'x' }, db }));
		expect(res.status).toBe(500);
		expect(await res.json()).toEqual({ error: 'Failed to resolve session' });
	});
});
