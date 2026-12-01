import { describe, it, expect } from 'vitest';
import type { Database } from 'sqlite3';
import { createHandle } from './handle';

const db = {} as Database;

function run(
	allowed: string,
	{
		path = '/api/session',
		method = 'GET',
		origin,
		locals = {} as Record<string, unknown>
	} = {} as {
		path?: string;
		method?: string;
		origin?: string;
		locals?: Record<string, unknown>;
	}
) {
	const headers = origin ? { origin } : undefined;
	const event = {
		url: new URL(`http://localhost${path}`),
		request: new Request(`http://localhost${path}`, { method, headers }),
		locals
	};
	// eslint-disable-next-line @typescript-eslint/no-explicit-any
	return createHandle(
		db,
		allowed
	)({ event: event as any, resolve: async () => new Response('ok') });
}

describe('createHandle', () => {
	it('provides locals.db without replacing an existing one', async () => {
		const locals: Record<string, unknown> = {};
		await run('*', { locals });
		expect(locals.db).toBe(db);
		const other = {};
		const withDb: Record<string, unknown> = { db: other };
		await run('*', { locals: withDb });
		expect(withDb.db).toBe(other);
	});

	it('answers session API preflights', async () => {
		const res = await run('*', { method: 'OPTIONS', origin: 'https://a.example' });
		expect(res.status).toBe(204);
		expect(res.headers.get('Access-Control-Allow-Origin')).toBe('*');
		expect(res.headers.get('Access-Control-Allow-Methods')).toBe('GET, POST, OPTIONS');
		expect(res.headers.get('Access-Control-Allow-Headers')).toBe('Content-Type');
		expect(res.headers.get('Access-Control-Max-Age')).toBe('86400');
	});

	it('rejects preflights from unknown or missing origins', async () => {
		const allowed = 'https://a.example, https://b.example';
		expect((await run(allowed, { method: 'OPTIONS', origin: 'https://c.example' })).status).toBe(
			403
		);
		expect((await run('*', { method: 'OPTIONS' })).status).toBe(403);
	});

	it('adds CORS headers to session API responses for allowed origins', async () => {
		const res = await run('https://a.example, https://b.example', { origin: 'https://b.example' });
		expect(await res.text()).toBe('ok');
		expect(res.headers.get('Access-Control-Allow-Origin')).toBe('https://b.example');
		expect(res.headers.get('Access-Control-Allow-Methods')).toBe('GET, POST, OPTIONS');
		expect(res.headers.get('Access-Control-Allow-Headers')).toBe('Content-Type');
	});

	it('leaves other responses alone', async () => {
		const other = await run('*', {
			path: '/api/img',
			method: 'OPTIONS',
			origin: 'https://a.example'
		});
		expect(await other.text()).toBe('ok');
		expect(other.headers.get('Access-Control-Allow-Origin')).toBeNull();
		const denied = await run('https://a.example', { origin: 'https://x.example' });
		expect(denied.headers.get('Access-Control-Allow-Origin')).toBeNull();
	});
});
