import { rgb, type PDFDocument, type PDFFont, type PDFImage, type PDFPage } from 'pdf-lib';
import type { Brand } from './types';
import { WarningType, type GenerationReporter } from './generationEvents';
import fontkit from '@pdf-lib/fontkit';
import bwipjs from '@bwip-js/browser';

export interface PageStyles {
	margin: { left: number; right: number; top: number; bottom: number };
	colors: {
		gray: { r: number; g: number; b: number };
		black: { r: number; g: number; b: number };
		blue: { r: number; g: number; b: number };
	};
	fontSize: { title: number; heading: number; normal: number };
	lineHeight: { normal: number };
}

export function hexToRGBColor(hex: string) {
	const bigint = parseInt(hex.substring(1), 16);
	const r = (bigint >> 16) & 255;
	const g = (bigint >> 8) & 255;
	const b = bigint & 255;
	return rgb(r / 255, g / 255, b / 255);
}

export async function fetchUint8Array(url: string): Promise<{ img: Uint8Array; type: string }> {
	const response = await fetch(url);
	if (!response.ok) throw new Error(`${response.status}: ${response.statusText}`);
	const blob = await response.blob();
	const arrayBuffer = await blob.arrayBuffer();
	return { img: new Uint8Array(arrayBuffer), type: blob.type };
}

/** URL of the flag or alternative image shown for a row. */
export function getRowImageUrl(rowData: {
	alternativeImage?: string;
	countryAlpha2Code?: string;
}): string {
	if (rowData.alternativeImage) {
		if (rowData.alternativeImage.startsWith('dmun')) return '/logo/color/dmun.png';
		return `/api/img/${encodeURIComponent(rowData.alternativeImage)}`;
	}
	return `/flags/${rowData.countryAlpha2Code?.toLowerCase()}.png`;
}

function isJpeg(bytes: Uint8Array) {
	return bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
}
function isPng(bytes: Uint8Array) {
	return bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47;
}

/**
 * Images are fetched, decoded and embedded once per document and shared by
 * every page that draws them. pdf-lib compresses each embedded image during
 * `save()`, so embedding the same logo on every page made `save()` the
 * slowest step by far and bloated the file.
 *
 * A failed load stays cached as a rejected promise, so a missing image is not
 * refetched for every row that uses it.
 */
const embeddedImages = new WeakMap<PDFDocument, Map<string, Promise<PDFImage>>>();
export function embedImageOnce(pdfDoc: PDFDocument, url: string): Promise<PDFImage> {
	let docImages = embeddedImages.get(pdfDoc);
	if (!docImages) {
		docImages = new Map();
		embeddedImages.set(pdfDoc, docImages);
	}
	let image = docImages.get(url);
	if (!image) {
		image = fetchUint8Array(url).then(({ img, type }) => {
			if (isJpeg(img)) return pdfDoc.embedJpg(img);
			if (isPng(img)) return pdfDoc.embedPng(img);
			throw new Error(`Unsupported image type ${type || 'unknown'} (${url})`);
		});
		// Avoid unhandled rejection noise; callers still see the error.
		image.catch(() => {});
		docImages.set(url, image);
	}
	return image;
}

/**
 * Draws a Code 128 barcode as vector bars, stretched to fill the given box.
 * Sharper in print than a raster image and needs no canvas (works in workers).
 */
export function drawBarcode(
	page: PDFPage,
	text: string,
	box: { x: number; y: number; width: number; height: number }
) {
	const [symbol] = bwipjs.raw('code128', text, {}) as Array<{ sbs: number[] }>;
	const modules = symbol.sbs.reduce((sum, w) => sum + w, 0);
	const moduleWidth = box.width / modules;
	let x = box.x;
	symbol.sbs.forEach((w, i) => {
		// sbs alternates bar, space, bar, ... starting with a bar
		if (i % 2 === 0) {
			page.drawRectangle({
				x,
				y: box.y,
				width: w * moduleWidth,
				height: box.height,
				color: rgb(0, 0, 0)
			});
		}
		x += w * moduleWidth;
	});
}

/**
 * Hausschrift of the DMUN Corporate Design is Outfit (Regular 400 / Bold 700).
 * Outfit only covers Latin scripts, so pages whose text needs other glyphs
 * (e.g. Cyrillic or Greek country names) fall back to Inter.
 */
const FONT_FILES = {
	outfit: { regular: '/fonts/Outfit-Regular.ttf', bold: '/fonts/Outfit-Bold.ttf' },
	inter: { regular: '/fonts/Inter-Regular.ttf', bold: '/fonts/Inter-Bold.ttf' }
} as const;
type FontFamily = keyof typeof FONT_FILES;
type FontWeight = 'regular' | 'bold';

const fontBytesCache = new Map<string, Promise<ArrayBuffer>>();
function loadFontBytes(url: string): Promise<ArrayBuffer> {
	let bytes = fontBytesCache.get(url);
	if (!bytes) {
		bytes = fetch(url).then((res) => {
			if (!res.ok) throw new Error(`${res.status}: ${res.statusText} (${url})`);
			return res.arrayBuffer();
		});
		bytes.catch(() => fontBytesCache.delete(url));
		fontBytesCache.set(url, bytes);
	}
	return bytes;
}

let outfitGlyphCheck: Promise<(codePoint: number) => boolean> | undefined;
function getOutfitGlyphCheck() {
	outfitGlyphCheck ??= Promise.all(
		(['regular', 'bold'] as const).map(async (weight) =>
			fontkit.create(new Uint8Array(await loadFontBytes(FONT_FILES.outfit[weight])))
		)
	).then((fonts) => (codePoint: number) => fonts.every((f) => f.hasGlyphForCodePoint(codePoint)));
	outfitGlyphCheck.catch(() => (outfitGlyphCheck = undefined));
	return outfitGlyphCheck;
}

// Fonts are embedded once per document and shared by all its pages.
const embeddedFonts = new WeakMap<PDFDocument, Map<string, Promise<PDFFont>>>();
function embedFontOnce(pdfDoc: PDFDocument, family: FontFamily, weight: FontWeight) {
	let docFonts = embeddedFonts.get(pdfDoc);
	if (!docFonts) {
		docFonts = new Map();
		embeddedFonts.set(pdfDoc, docFonts);
	}
	const key = `${family}-${weight}`;
	let font = docFonts.get(key);
	if (!font) {
		font = loadFontBytes(FONT_FILES[family][weight]).then((bytes) => pdfDoc.embedFont(bytes));
		docFonts.set(key, font);
	}
	return font;
}

/**
 * Loads the fonts for one page. Pass every text that will be drawn on the page
 * so a fallback can be chosen if Outfit is missing glyphs for any of them.
 */
export async function loadCustomFonts(
	pdfDoc: PDFDocument,
	texts: (string | undefined | null)[] = []
): Promise<{ regular: PDFFont; bold: PDFFont }> {
	pdfDoc.registerFontkit(fontkit);
	const hasGlyph = await getOutfitGlyphCheck();
	const coveredByOutfit = texts.every(
		(text) =>
			!text ||
			Array.from(text).every((char) => /\s/.test(char) || hasGlyph(char.codePointAt(0)!))
	);
	const family: FontFamily = coveredByOutfit ? 'outfit' : 'inter';
	const [regular, bold] = await Promise.all([
		embedFontOnce(pdfDoc, family, 'regular'),
		embedFontOnce(pdfDoc, family, 'bold')
	]);
	return { regular, bold };
}

export function drawText(
	this_: { page: PDFPage; reporter: GenerationReporter },
	font: PDFFont,
	text: string,
	options: Parameters<PDFPage['drawText']>[1] & { size: number },
	path: string[]
) {
	this_.page.setFont(font);
	const { width: pageWidth } = this_.page.getSize();
	const textWidth = font.widthOfTextAtSize(text, options.size);
	if (pageWidth - 10 < textWidth) {
		this_.reporter.warning({
			type: WarningType.SUPERSET,
			message: 'Text überschreitet eventuell die Seitenränder.',
			details: text,
			path
		});
	}
	this_.page.drawText(text, options);
}

export function widthOfTextAtSize(_this: any, font: any, text: string, size: number) {
	return font.widthOfTextAtSize(text, size);
}

export function getBrandInfo(brand: Brand) {
	// For color badges
	let brandLogo: string;
	let primaryColor: string;
	let conferenceName: string;
	switch (brand) {
		case 'MUN-SH':
			brandLogo = '/logo/color/mun-sh.png';
			primaryColor = '#0089E3';
			conferenceName = `Schleswig-Holstein ${new Date().getFullYear()}`;
			break;
		case 'MUNBW':
			brandLogo = '/logo/color/munbw.png';
			primaryColor = '#0C4695';
			conferenceName = `Baden-Württemberg ${new Date().getFullYear()}`;
			break;
		case "DMUN":
			brandLogo = '/logo/color/dmun-brand-logo.png';
			primaryColor = '#01548F'; // DMUN-Blau
			conferenceName = ``;
			break;
		case 'UN':
			brandLogo = '/logo/color/un-logo.png';
			primaryColor = '#5b92e5';
			conferenceName = ``;
			break;
		default:
			brandLogo = '';
			primaryColor = '#000000';
			conferenceName = '';
	}
	return { brandLogo, primaryColor, conferenceName };
}
