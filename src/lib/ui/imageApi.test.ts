import { afterEach, describe, expect, it, vi } from 'vitest';
import {
	deleteImage,
	editImage,
	fetchImageList,
	imageExtension,
	imageTitleFromFileName,
	renameImage,
	uploadImage
} from './imageApi';

const fetchMock = vi.fn();
vi.stubGlobal('fetch', fetchMock);

const reply = (body: unknown, init?: ResponseInit) =>
	fetchMock.mockResolvedValueOnce(
		new Response(typeof body === 'string' ? body : JSON.stringify(body), init)
	);

afterEach(() => fetchMock.mockReset());

const image = { title: 'logo', extension: 'png', url: '/api/img/logo' };

describe('fetchImageList', () => {
	it('returns the list', async () => {
		reply([image]);
		expect(await fetchImageList()).toEqual([image]);
		expect(fetchMock).toHaveBeenCalledWith('/api/img');
	});

	it('throws on failure', async () => {
		reply('', { status: 500 });
		await expect(fetchImageList()).rejects.toThrow('Fehler beim Laden der Bilder');
	});
});

describe('renameImage', () => {
	it('sends the new title', async () => {
		reply('');
		await renameImage('a b', 'c');
		expect(fetchMock).toHaveBeenCalledWith('/api/img/a%20b', {
			method: 'PUT',
			headers: { 'Content-Type': 'application/json' },
			body: '{"title":"c"}'
		});
	});

	it('throws the server message or a fallback', async () => {
		reply('Name vergeben', { status: 409 });
		await expect(renameImage('a', 'b')).rejects.toThrow('Name vergeben');
		reply('', { status: 500 });
		await expect(renameImage('a', 'b')).rejects.toThrow('Umbenennen fehlgeschlagen');
	});
});

describe('editImage', () => {
	const settings = {
		fitMode: 'cover' as const,
		zoom: 1,
		offsetX: 0,
		offsetY: 0,
		backgroundColor: '#fff'
	};

	it('returns the updated image', async () => {
		reply(image);
		expect(await editImage('logo', settings)).toEqual(image);
		expect(fetchMock.mock.calls[0][1].method).toBe('PATCH');
	});

	it('throws on failure', async () => {
		reply('', { status: 500 });
		await expect(editImage('logo', settings)).rejects.toThrow('Bearbeiten fehlgeschlagen');
	});
});

describe('deleteImage', () => {
	it('deletes and throws on failure', async () => {
		reply('');
		await deleteImage('logo');
		expect(fetchMock).toHaveBeenCalledWith('/api/img/logo', { method: 'DELETE' });
		reply('', { status: 500 });
		await expect(deleteImage('logo')).rejects.toThrow('Löschen fehlgeschlagen');
	});
});

describe('uploadImage', () => {
	const file = new File(['png'], 'logo.png', { type: 'image/png' });

	it('posts the file with title and extension headers', async () => {
		reply(image);
		expect(await uploadImage(file, 'Logo', 'png')).toEqual(image);
		const [url, init] = fetchMock.mock.calls[0];
		expect(url).toBe('/api/img');
		expect(init.headers.get('X-Image-Title')).toBe('Logo');
		expect(init.headers.get('X-Image-Extension')).toBe('png');
		expect(init.headers.get('Content-Type')).toBe('image/png');
	});

	it('returns undefined when the server refuses', async () => {
		reply('', { status: 400 });
		expect(await uploadImage(file, 'Logo', 'png')).toBeUndefined();
	});
});

it('imageExtension accepts image types only', () => {
	expect(imageExtension('a.PNG')).toBe('png');
	expect(imageExtension('a.b.jpeg')).toBe('jpeg');
	expect(imageExtension('a.gif')).toBeUndefined();
	expect(imageExtension('noext')).toBeUndefined();
});

it('imageTitleFromFileName strips everything from the first dot', () => {
	expect(imageTitleFromFileName('logo.final.png')).toBe('logo');
	expect(imageTitleFromFileName('.hidden')).toBe('.hidden');
});
