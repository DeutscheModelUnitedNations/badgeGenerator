import { describe, it, expect, vi, afterEach } from 'vitest';
import { load } from './+page.server';
import { createEvent, createTestDb } from '$lib/server/testing';
import { dbRun } from '$lib/server/db';

afterEach(() => vi.restoreAllMocks());

describe('page load', () => {
	it('has no session data without a token', async () => {
		expect(await load(createEvent({}))).toEqual({ sessionData: null });
	});

	it('loads the session of the token', async () => {
		const db = await createTestDb();
		await dbRun(db, 'INSERT INTO sessions VALUES (?, ?, ?, ?)', [
			't1',
			'{"name":"Ada"}',
			0,
			Date.now() + 1e5
		]);
		expect(await load(createEvent({ url: 'http://localhost/?t=t1', db }))).toEqual({
			sessionData: { name: 'Ada' }
		});
	});

	it('reports unknown and expired tokens', async () => {
		const db = await createTestDb();
		await dbRun(db, 'INSERT INTO sessions VALUES (?, ?, ?, ?)', ['old', '{}', 0, 1]);
		expect(await load(createEvent({ url: 'http://localhost/?t=nope', db }))).toEqual({
			sessionData: null,
			tokenError: 'not_found'
		});
		expect(await load(createEvent({ url: 'http://localhost/?t=old', db }))).toEqual({
			sessionData: null,
			tokenError: 'expired'
		});
	});

	it('reports database errors', async () => {
		vi.spyOn(console, 'error').mockImplementation(() => {});
		const db = await createTestDb();
		await dbRun(db, 'DROP TABLE sessions');
		expect(await load(createEvent({ url: 'http://localhost/?t=x', db }))).toEqual({
			sessionData: null,
			tokenError: 'error'
		});
	});
});
