import type { ImageEditSettings, ImageListItem } from '$lib/types';

const imageUrl = (title: string) => `/api/img/${encodeURIComponent(title)}`;

async function ensureOk(response: Response, fallback: string): Promise<Response> {
	if (!response.ok) {
		const text = await response.text();
		throw new Error(text || fallback);
	}
	return response;
}

const jsonRequest = (method: string, body: unknown): RequestInit => ({
	method,
	headers: { 'Content-Type': 'application/json' },
	body: JSON.stringify(body)
});

export async function fetchImageList(): Promise<ImageListItem[]> {
	const response = await fetch('/api/img');
	if (!response.ok) throw new Error('Fehler beim Laden der Bilder');
	return response.json();
}

export async function renameImage(oldTitle: string, newTitle: string): Promise<void> {
	const response = await fetch(imageUrl(oldTitle), jsonRequest('PUT', { title: newTitle }));
	await ensureOk(response, 'Umbenennen fehlgeschlagen');
}

export async function editImage(
	title: string,
	settings: ImageEditSettings
): Promise<ImageListItem> {
	const response = await fetch(imageUrl(title), jsonRequest('PATCH', settings));
	return (await ensureOk(response, 'Bearbeiten fehlgeschlagen')).json();
}

export async function deleteImage(title: string): Promise<void> {
	const response = await fetch(imageUrl(title), { method: 'DELETE' });
	if (!response.ok) throw new Error('Löschen fehlgeschlagen');
}

const VALID_EXTENSIONS = ['png', 'jpg', 'jpeg', 'svg'];

/** Lower-case file extension if it is an uploadable image type, else undefined. */
export function imageExtension(fileName: string): string | undefined {
	const ext = fileName.split('.').pop()?.toLowerCase() || '';
	return VALID_EXTENSIONS.includes(ext) ? ext : undefined;
}

/** Default image title: the file name up to the first dot. */
export function imageTitleFromFileName(fileName: string): string {
	return fileName.split('.').shift() || fileName;
}

/** Uploads one image; returns the stored image or undefined if the server refused it. */
export async function uploadImage(
	file: File,
	title: string,
	extension: string
): Promise<ImageListItem | undefined> {
	const response = await fetch('/api/img', {
		method: 'POST',
		headers: new Headers({
			'X-Image-Title': title,
			'X-Image-Extension': extension,
			'Content-Type': file.type
		}),
		body: await file.arrayBuffer()
	});
	return response.ok ? response.json() : undefined;
}
