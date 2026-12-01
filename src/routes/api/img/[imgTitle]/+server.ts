import sharp from 'sharp';
import type { RequestHandler } from './$types';
import type { ImageEditSettings } from '$lib/types';
import { dbGet, dbRun } from '$lib/server/db';
import { getImageListItem, renderEditedImage, validateEditSettings } from '$lib/server/images';
import { jsonResponse, textResponse } from '$lib/server/responses';

export const GET: RequestHandler = async ({ locals, params, url }) => {
	try {
		const result = await dbGet<{ extension: string; image: string }>(
			locals.db,
			'SELECT extension, image FROM image WHERE title = ?',
			[params.imgTitle]
		);
		if (!result) {
			console.error('Image not found:', params.imgTitle);
			return textResponse('Image not found', 404);
		}

		let image: Buffer = Buffer.from(result.image, 'base64');
		if (url.searchParams.has('preview')) {
			image = await sharp(image).resize({ width: 200 }).toBuffer();
		}

		console.info('Image found:', params.imgTitle);
		return new Response(new Uint8Array(image), {
			headers: {
				'Content-Type': `image/${result.extension}`,
				'Content-Disposition': `inline; filename="${params.imgTitle}.${result.extension}"`,
				'Cache-Control': 'public, max-age=31536000, immutable'
			}
		});
	} catch (err) {
		console.error(err);
		return textResponse('Database error', 500);
	}
};

export const DELETE: RequestHandler = async ({ locals, params }) => {
	try {
		await dbRun(locals.db, 'DELETE FROM image WHERE title = ?', [params.imgTitle]);
		return textResponse('Image deleted', 200);
	} catch {
		return textResponse('Database error', 500);
	}
};

/** Responds with the list entry of `title` after an update. */
async function updatedImageResponse(
	db: App.Locals['db'],
	title: string,
	notFound: () => Response
): Promise<Response> {
	const updatedImage = await getImageListItem(db, title);
	return updatedImage ? jsonResponse(updatedImage, 200) : notFound();
}

/** Renames an image. */
export const PUT: RequestHandler = async ({ locals, params, request }) => {
	try {
		const { title: newTitle } = await request.json();
		if (!newTitle || typeof newTitle !== 'string') {
			return textResponse('Missing or invalid title', 400);
		}
		if (newTitle === params.imgTitle) {
			return textResponse('New title is the same as old title', 400);
		}
		if (await dbGet(locals.db, 'SELECT title FROM image WHERE title = ?', [newTitle])) {
			return textResponse('An image with this title already exists', 409);
		}

		await dbRun(locals.db, 'UPDATE image SET title = ? WHERE title = ?', [
			newTitle,
			params.imgTitle
		]);
		return updatedImageResponse(locals.db, newTitle, () =>
			textResponse('Image not found after update', 404)
		);
	} catch (err) {
		console.error('Error renaming image:', err);
		return textResponse('Database error', 500);
	}
};

/** Re-renders an image from its original upload with new edit settings. */
export const PATCH: RequestHandler = async ({ locals, params, request }) => {
	try {
		const settings: ImageEditSettings = await request.json();
		const invalid = validateEditSettings(settings);
		if (invalid) return new Response(invalid, { status: 400 });

		const result = await dbGet<{ extension: string; image: string; originalImage?: string }>(
			locals.db,
			'SELECT extension, image, originalImage FROM image WHERE title = ?',
			[params.imgTitle]
		);
		if (!result) return new Response('Image not found', { status: 404 });

		// Images uploaded before originals were stored only have the processed version
		const source = Buffer.from(result.originalImage || result.image, 'base64');
		const processed = await renderEditedImage(source, result.extension, settings);
		const { width, height } = await sharp(processed).metadata();

		await dbRun(
			locals.db,
			'UPDATE image SET image = ?, width = ?, height = ?, fileSize = ? WHERE title = ?',
			[processed.toString('base64'), width, height, processed.length, params.imgTitle]
		);
		return updatedImageResponse(
			locals.db,
			params.imgTitle,
			() => new Response('Image not found after update', { status: 404 })
		);
	} catch (err) {
		console.error('Error editing image:', err);
		return textResponse('Error processing image', 500);
	}
};
