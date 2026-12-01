import type { RequestHandler } from './$types';
import { findSession } from '$lib/server/sessions';
import { jsonResponse } from '$lib/server/responses';

export const GET: RequestHandler = async ({ params, locals }) => {
	try {
		const session = await findSession(locals.db, params.token);
		if (session.status === 'not_found') return jsonResponse({ error: 'Session not found' }, 404);
		if (session.status === 'expired') return jsonResponse({ error: 'Session expired' }, 410);
		return jsonResponse(session.data, 200);
	} catch (err) {
		console.error('Failed to resolve session:', err);
		return jsonResponse({ error: 'Failed to resolve session' }, 500);
	}
};
