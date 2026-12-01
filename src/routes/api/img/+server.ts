import type { RequestHandler } from './$types';
import type { ImageListItem } from '$lib/types';
import { dbRun } from '$lib/server/db';
import { listImages, prepareUpload } from '$lib/server/images';
import { jsonResponse, textResponse } from '$lib/server/responses';

const MAX_SIZE = 10 * 1024 * 1024; // 10MB

export const GET: RequestHandler = async ({ locals }) => {
	try {
		return jsonResponse(await listImages(locals.db), 200);
	} catch (err) {
		console.error('Failed to fetch images:', err);
		return new Response('Failed to fetch images', { status: 500 });
	}
};

export const POST: RequestHandler = async ({ request, locals }) => {
	try {
		console.info('POST /api/img');
		const bytes = new Uint8Array(await request.arrayBuffer());
		const title = request.headers.get('X-Image-Title');
		const extension = request.headers.get('X-Image-Extension');

		if (!title || !extension) return textResponse('Missing required headers', 400);
		if (bytes.length > MAX_SIZE) return new Response('File too large', { status: 413 });

		// The original is kept for later editing
		const originalImage = Buffer.from(bytes).toString('base64');
		const { image, width, height } = await prepareUpload(bytes);
		const createdAt = new Date().toISOString();
		const fileSize = image.length;

		await dbRun(
			locals.db,
			`INSERT OR REPLACE INTO image (title, extension, image, createdAt, width, height, fileSize, originalImage)
			VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
			[
				title,
				extension,
				image.toString('base64'),
				createdAt,
				width,
				height,
				fileSize,
				originalImage
			]
		);

		const url = `/api/img/${encodeURIComponent(title)}`;
		const item: ImageListItem = { title, extension, url, createdAt, width, height, fileSize };
		return jsonResponse(item, 201, { Location: url });
	} catch (err) {
		console.error('Failed to process image:', err);
		return textResponse('Failed to process image', 500);
	}
};
