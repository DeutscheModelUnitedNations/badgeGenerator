import { describe, it, expect, vi, afterEach } from 'vitest';
import sqlite3 from 'sqlite3';
import { dbAll, dbGet, dbRun, initDatabase } from './db';
import { createTestDb } from './testing';

afterEach(() => vi.restoreAllMocks());

describe('db helpers', () => {
	it('run, get and all', async () => {
		const db = await createTestDb();
		await dbRun(db, 'INSERT INTO sessions VALUES (?, ?, ?, ?)', ['a', '{}', 1, 2]);
		expect(await dbGet(db, 'SELECT token FROM sessions WHERE token = ?', ['a'])).toEqual({
			token: 'a'
		});
		expect(await dbGet(db, 'SELECT token FROM sessions WHERE token = ?', ['b'])).toBeUndefined();
		expect(await dbAll(db, 'SELECT token FROM sessions')).toEqual([{ token: 'a' }]);
	});

	it('rejects on SQL errors', async () => {
		const db = await createTestDb();
		await expect(dbRun(db, 'NOPE')).rejects.toThrow();
		await expect(dbGet(db, 'NOPE')).rejects.toThrow();
		await expect(dbAll(db, 'NOPE')).rejects.toThrow();
	});
});

describe('initDatabase', () => {
	it('is idempotent', async () => {
		vi.spyOn(console, 'info').mockImplementation(() => {});
		const errors = vi.spyOn(console, 'error').mockImplementation(() => {});
		const db = await createTestDb();
		await initDatabase(db);
		expect(errors).not.toHaveBeenCalled();
	});

	it('adds missing columns to old image tables', async () => {
		vi.spyOn(console, 'info').mockImplementation(() => {});
		const db = new sqlite3.Database(':memory:');
		await dbRun(db, 'CREATE TABLE image (title TEXT PRIMARY KEY, extension TEXT, image TEXT)');
		await initDatabase(db);
		const columns = await dbAll<{ name: string }>(db, 'PRAGMA table_info(image)');
		expect(columns.map((c) => c.name)).toEqual([
			'title',
			'extension',
			'image',
			'createdAt',
			'width',
			'height',
			'fileSize',
			'originalImage'
		]);
	});

	it('deletes expired sessions', async () => {
		vi.spyOn(console, 'info').mockImplementation(() => {});
		const db = await createTestDb();
		await dbRun(db, 'INSERT INTO sessions VALUES (?, ?, ?, ?)', ['old', '{}', 0, 1]);
		await dbRun(db, 'INSERT INTO sessions VALUES (?, ?, ?, ?)', ['new', '{}', 0, Date.now() + 1e6]);
		await initDatabase(db);
		expect(await dbAll(db, 'SELECT token FROM sessions')).toEqual([{ token: 'new' }]);
	});

	it('logs but survives failing cleanup and migrations', async () => {
		vi.spyOn(console, 'info').mockImplementation(() => {});
		const errors = vi.spyOn(console, 'error').mockImplementation(() => {});
		const fail = new Error('disk I/O error');
		const db = {
			run: (sql: string, _params: unknown, cb: (err: Error | null) => void) =>
				cb(sql.includes('CREATE TABLE') ? null : fail)
		} as unknown as sqlite3.Database;
		await initDatabase(db);
		expect(errors).toHaveBeenCalledWith('Database Hook: Error cleaning up expired sessions', fail);
		expect(errors).toHaveBeenCalledWith('Database Hook: Error adding column width', fail);
	});

	it('fails when a table cannot be created', async () => {
		vi.spyOn(console, 'info').mockImplementation(() => {});
		const db = {
			run: (_sql: string, _params: unknown, cb: (err: Error | null) => void) => cb(new Error('x'))
		} as unknown as sqlite3.Database;
		await expect(initDatabase(db)).rejects.toThrow('x');
	});
});
