import type { Handle } from '@sveltejs/kit';
import type { Database } from 'sqlite3';

const SESSION_API = '/api/session';
const CORS_HEADERS = {
	'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
	'Access-Control-Allow-Headers': 'Content-Type'
};

/**
 * Resolves the `Access-Control-Allow-Origin` value for a request origin.
 * `allowedOrigins` is "*" or a comma-separated list of origins.
 */
function createCorsResolver(allowedOrigins: string) {
	const list = allowedOrigins === '*' ? null : allowedOrigins.split(',').map((o) => o.trim());
	return (requestOrigin: string | null): string | null => {
		if (!requestOrigin) return null;
		if (!list) return '*';
		return list.includes(requestOrigin) ? requestOrigin : null;
	};
}

function preflightResponse(corsOrigin: string | null): Response {
	if (!corsOrigin) return new Response(null, { status: 403 });
	return new Response(null, {
		status: 204,
		headers: {
			'Access-Control-Allow-Origin': corsOrigin,
			...CORS_HEADERS,
			'Access-Control-Max-Age': '86400'
		}
	});
}

/** Server hook: provides `locals.db` and CORS for the session API. */
export function createHandle(db: Database, allowedOrigins: string): Handle {
	const getCorsOrigin = createCorsResolver(allowedOrigins);

	return async ({ event, resolve }) => {
		event.locals.db ??= db;

		const corsOrigin = getCorsOrigin(event.request.headers.get('origin'));
		const isSessionApi = event.url.pathname.startsWith(SESSION_API);

		if (isSessionApi && event.request.method === 'OPTIONS') {
			return preflightResponse(corsOrigin);
		}

		const resp = await resolve(event);
		if (isSessionApi && corsOrigin) {
			resp.headers.set('Access-Control-Allow-Origin', corsOrigin);
			for (const [name, value] of Object.entries(CORS_HEADERS)) resp.headers.set(name, value);
		}
		return resp;
	};
}
