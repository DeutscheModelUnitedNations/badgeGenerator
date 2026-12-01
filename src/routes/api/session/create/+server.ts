import type { RequestHandler } from './$types';
import { redirect } from '@sveltejs/kit';
import { createSession, pickSessionData, type SessionData } from '$lib/server/sessions';
import { jsonResponse, textResponse } from '$lib/server/responses';

/** Reads the session fields from a JSON or form (multipart/urlencoded) body. */
async function readSessionData(request: Request, isJson: boolean): Promise<SessionData> {
	if (isJson) {
		const json = await request.json();
		return pickSessionData((field) => json[field]);
	}
	const formData = await request.formData();
	return pickSessionData((field) => formData.get(field)?.toString());
}

/**
 * Creates a session. JSON requests (likely cross-origin API calls) get the
 * token and URL as JSON; form submissions are redirected to the page.
 */
export const POST: RequestHandler = async ({ request, locals, url }) => {
	const isJson = (request.headers.get('content-type') || '').includes('application/json');
	let redirectUrl: string;

	try {
		const data = await readSessionData(request, isJson);
		if (!data.name) return textResponse('Name is required', 400);

		const { token } = await createSession(locals.db, data);
		redirectUrl = `${url.origin}/?t=${token}`;
		if (isJson) return jsonResponse({ token, url: redirectUrl }, 201);
	} catch (err) {
		console.error('Failed to create session:', err);
		return textResponse('Failed to create session', 500);
	}

	redirect(302, redirectUrl);
};
