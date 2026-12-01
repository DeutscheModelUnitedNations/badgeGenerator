import type { RequestHandler } from './$types';
import { createSession, type SessionData } from '$lib/server/sessions';
import { jsonResponse } from '$lib/server/responses';

/** Creates a session from a JSON body; responds with its token and URL. */
export const POST: RequestHandler = async ({ request, locals, url }) => {
	try {
		const data: SessionData = await request.json();
		if (!data.name) return jsonResponse({ error: 'Name is required' }, 400);

		const { token, expiresAt } = await createSession(locals.db, data);

		// Use X-Forwarded-* headers if behind a proxy
		const proto = request.headers.get('x-forwarded-proto') || url.protocol.replace(':', '');
		const host = request.headers.get('x-forwarded-host') || url.host;

		return jsonResponse(
			{
				token,
				url: `${proto}://${host}/?t=${token}`,
				expiresAt: new Date(expiresAt).toISOString()
			},
			201
		);
	} catch (err) {
		console.error('Failed to create session:', err);
		return jsonResponse({ error: 'Failed to create session' }, 500);
	}
};
