/**
 * Test helpers for running the PDF generators in node: a stubbed `fetch`
 * serving real fonts and small generated images, plus stubs for the browser
 * APIs used to build the DMUN flag image.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import sharp from 'sharp';
import { vi } from 'vitest';
import { PDFDocument, decodePDFRawStream, PDFArray, PDFRawStream, type PDFRef } from 'pdf-lib';
import type { GenerationReporter } from '../generationEvents';

const FONT_DIR = join(process.cwd(), 'static', 'fonts');

async function solidImage(format: 'png' | 'jpeg', width = 40, height = 30) {
	const buffer = await sharp({
		create: { width, height, channels: 3, background: { r: 200, g: 30, b: 30 } }
	})
		[format]()
		.toBuffer();
	return new Uint8Array(buffer);
}

/** URL paths (or path prefixes ending in `/`) that respond with 404. */
const FAILING = ['/flags/zz.png', '/api/img/missing'];

export async function stubPdfFetch() {
	const png = await solidImage('png');
	const jpeg = await solidImage('jpeg');
	const gif = new Uint8Array([0x47, 0x49, 0x46, 0x38, 0x39, 0x61]);
	const fetchMock = vi.fn(async (input: string | URL) => {
		const url = String(input);
		if (FAILING.includes(url))
			return new Response('not found', { status: 404, statusText: 'Not Found' });
		if (url.startsWith('/fonts/')) {
			return new Response(readFileSync(join(FONT_DIR, url.slice('/fonts/'.length))));
		}
		if (url === '/api/img/animated')
			return new Response(gif, { headers: { 'Content-Type': 'image/gif' } });
		if (url.startsWith('/api/img/'))
			return new Response(jpeg, { headers: { 'Content-Type': 'image/jpeg' } });
		return new Response(png, { headers: { 'Content-Type': 'image/png' } });
	});
	vi.stubGlobal('fetch', fetchMock);

	// Used by the `dmun` alternative image (pads the DMUN logo to 4:3)
	vi.stubGlobal(
		'createImageBitmap',
		vi.fn(async () => ({ width: 40, height: 20, close: vi.fn() }))
	);
	vi.stubGlobal(
		'OffscreenCanvas',
		class {
			constructor(
				public width: number,
				public height: number
			) {}
			getContext() {
				return { fillStyle: '', fillRect: vi.fn(), drawImage: vi.fn() };
			}
			async convertToBlob() {
				return new Blob([png as BlobPart], { type: 'image/png' });
			}
		}
	);
	return fetchMock;
}

export function recordingReporter() {
	const reporter = {
		progress: vi.fn(),
		saving: vi.fn(),
		warning: vi.fn()
	} satisfies GenerationReporter;
	return reporter;
}

/** Page sizes and decoded content streams of a saved PDF, for snapshots. */
export async function describePdf(bytes: Uint8Array) {
	const doc = await PDFDocument.load(bytes);
	return doc.getPages().map((page) => {
		const contents = page.node.Contents();
		const streams =
			contents instanceof PDFArray
				? contents.asArray().map((ref) => doc.context.lookup(ref as PDFRef))
				: [contents];
		const content = streams
			.map((stream) => {
				if (stream instanceof PDFRawStream) {
					return new TextDecoder('latin1').decode(decodePDFRawStream(stream).decode());
				}
				return String(stream);
			})
			.join('\n');
		const { width, height } = page.getSize();
		return { width, height, content };
	});
}

export async function makeTemplatePdf(pageCount: number) {
	const doc = await PDFDocument.create();
	for (let i = 0; i < pageCount; i++) {
		doc.addPage([400, 200]).drawText(`Template ${i + 1}`, { x: 10, y: 10, size: 12 });
	}
	return doc.save();
}
