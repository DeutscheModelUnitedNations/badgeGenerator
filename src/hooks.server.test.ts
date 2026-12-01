import { describe, it, expect, vi, afterEach } from 'vitest';
import { mkdtempSync, existsSync } from 'fs';
import { tmpdir } from 'os';
import { join } from 'path';

afterEach(() => {
	vi.unstubAllEnvs();
	vi.restoreAllMocks();
	vi.resetModules();
});

describe('hooks.server', () => {
	it('opens the database in DATA_DIR and serves it to requests', async () => {
		vi.spyOn(console, 'info').mockImplementation(() => {});
		const dataDir = join(mkdtempSync(join(tmpdir(), 'badges-')), 'data');
		vi.stubEnv('DATA_DIR', dataDir);
		vi.stubEnv('CORS_ALLOWED_ORIGINS', 'https://a.example');
		const { handle } = await import('./hooks.server');
		expect(existsSync(join(dataDir, 'db.sqlite'))).toBe(true);

		const locals: Record<string, unknown> = {};
		const event = {
			url: new URL('http://localhost/api/session'),
			request: new Request('http://localhost/api/session', {
				method: 'OPTIONS',
				headers: { origin: 'https://a.example' }
			}),
			locals
		};
		// eslint-disable-next-line @typescript-eslint/no-explicit-any
		const res = await handle({ event: event as any, resolve: async () => new Response() });
		expect(res.headers.get('Access-Control-Allow-Origin')).toBe('https://a.example');
		expect(locals.db).toBeDefined();
	});

	it('fails when the database cannot be opened', async () => {
		vi.spyOn(console, 'info').mockImplementation(() => {});
		vi.spyOn(console, 'error').mockImplementation(() => {});
		const file = join(mkdtempSync(join(tmpdir(), 'badges-')), 'db.sqlite');
		// A directory where the database file should be
		const { mkdirSync } = await import('fs');
		mkdirSync(file);
		vi.stubEnv('DATA_DIR', file.replace(/\/db\.sqlite$/, ''));
		vi.stubEnv('CORS_ALLOWED_ORIGINS', '');
		await expect(import('./hooks.server')).rejects.toThrow();
	});
});
