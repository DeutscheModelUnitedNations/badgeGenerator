import { findSession } from '$lib/server/sessions';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ url, locals }) => {
	const token = url.searchParams.get('t');
	if (!token) return { sessionData: null };

	try {
		const session = await findSession(locals.db, token);
		if (session.status !== 'found') return { sessionData: null, tokenError: session.status };
		return { sessionData: session.data };
	} catch (err) {
		console.error('Failed to resolve session:', err);
		return { sessionData: null, tokenError: 'error' };
	}
};
