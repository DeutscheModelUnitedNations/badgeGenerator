/** Plain-text response with an explicit `text/plain` content type. */
export function textResponse(body: string, status: number): Response {
	return new Response(body, { status, headers: { 'Content-Type': 'text/plain' } });
}

/** JSON response. */
export function jsonResponse(data: unknown, status = 200, headers: Record<string, string> = {}) {
	return new Response(JSON.stringify(data), {
		status,
		headers: { 'Content-Type': 'application/json', ...headers }
	});
}
