import { degrees, rgb, type PDFDocument, type PDFFont, type PDFImage, type PDFPage } from 'pdf-lib';
import type { Brand, CountryNameLanguage, PDFType, PlacardTemplateOptions } from './types';
import type { TableSchema } from './tableSchema';
import { generatePlacardPDF } from './placardGeneration';
import { generateVerticalBadgePDF } from './verticalBadgeGeneration';
import { generateHorizontalBadgePDF } from './horizontalBadgeGeneration';
import { generateFlagPDF } from './flagGeneration';
import { resetGenerationProgress } from './stores/progress.svelte';
import { addWarning, resetWarnings, WarningType } from './stores/warnings.svelte';
import { resolveTableData } from './dataResolver';
import fontkit from '@pdf-lib/fontkit';
import { CDN_ASSETS, cdnProxyUrl } from './cdn';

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

const imageBytesCache = new Map<string, Promise<Uint8Array>>();
function loadImageBytes(url: string): Promise<Uint8Array> {
	let bytes = imageBytesCache.get(url);
	if (!bytes) {
		bytes = fetchUint8Array(url).then(({ img }) => img);
		bytes.catch(() => imageBytesCache.delete(url));
		imageBytesCache.set(url, bytes);
	}
	return bytes;
}

// Logos are embedded once per document and shared by all its pages.
const embeddedImages = new WeakMap<PDFDocument, Map<string, Promise<PDFImage>>>();
/** Embeds the PNG at `url` (e.g. from `cdnProxyUrl()`) into the document once. */
export function embedPngOnce(pdfDoc: PDFDocument, url: string): Promise<PDFImage> {
	let docImages = embeddedImages.get(pdfDoc);
	if (!docImages) {
		docImages = new Map();
		embeddedImages.set(pdfDoc, docImages);
	}
	let image = docImages.get(url);
	if (!image) {
		image = loadImageBytes(url).then((bytes) => pdfDoc.embedPng(bytes));
		image.catch(() => docImages.delete(url));
		docImages.set(url, image);
	}
	return image;
}

/**
 * Draws an image as large as possible inside `box`, keeping its aspect ratio,
 * centered. With `rotate180` the image is drawn upside down in the same box.
 */
export function drawImageContained(
	page: PDFPage,
	image: PDFImage,
	box: { x: number; y: number; width: number; height: number },
	options: { opacity?: number; rotate180?: boolean } = {}
) {
	const scale = Math.min(box.width / image.width, box.height / image.height);
	const width = image.width * scale;
	const height = image.height * scale;
	const x = box.x + (box.width - width) / 2;
	const y = box.y + (box.height - height) / 2;
	if (options.rotate180) {
		// pdf-lib rotates around the anchor point, so anchor at the opposite corner
		page.drawImage(image, {
			x: x + width,
			y: y + height,
			width,
			height,
			rotate: degrees(180),
			opacity: options.opacity
		});
	} else {
		page.drawImage(image, { x, y, width, height, opacity: options.opacity });
	}
}

/**
 * The DMUN logo used in place of a flag, padded to the 4:3 flag aspect ratio
 * so it is not distorted when drawn into a flag frame.
 */
let dmunFlagImage: Promise<Uint8Array> | undefined;
function getDmunFlagImage(): Promise<Uint8Array> {
	dmunFlagImage ??= loadImageBytes(cdnProxyUrl(CDN_ASSETS.dmunLogo)).then(async (bytes) => {
		const bitmap = await createImageBitmap(new Blob([bytes as BlobPart]));
		const FLAG_ASPECT = 4 / 3;
		const width = Math.max(bitmap.width, Math.round(bitmap.height * FLAG_ASPECT));
		const height = Math.max(bitmap.height, Math.round(bitmap.width / FLAG_ASPECT));
		const canvas = new OffscreenCanvas(width, height);
		const ctx = canvas.getContext('2d')!;
		ctx.fillStyle = '#ffffff';
		ctx.fillRect(0, 0, width, height);
		ctx.drawImage(bitmap, (width - bitmap.width) / 2, (height - bitmap.height) / 2);
		bitmap.close();
		const blob = await canvas.convertToBlob({ type: 'image/png' });
		return new Uint8Array(await blob.arrayBuffer());
	});
	dmunFlagImage.catch(() => (dmunFlagImage = undefined));
	return dmunFlagImage;
}

export async function fetchFinalImageData(
	rowData: {
		alternativeImage?: string;
		countryAlpha2Code?: string;
	},
	path: string[]
): Promise<{ img: Uint8Array | undefined; type: string | undefined }> {
	try {
		if (rowData.alternativeImage) {
			if (rowData.alternativeImage.startsWith('dmun')) {
				return { img: await getDmunFlagImage(), type: 'image/png' };
			}
			return await fetchUint8Array(`/api/img/${encodeURIComponent(rowData.alternativeImage)}`);
		} else {
			return await fetchUint8Array(`/flags/${rowData.countryAlpha2Code?.toLowerCase()}.png`);
		}
	} catch (error: any) {
		console.error(error);
		return { img: undefined, type: undefined };
	}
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
			!text || Array.from(text).every((char) => /\s/.test(char) || hasGlyph(char.codePointAt(0)!))
	);
	const family: FontFamily = coveredByOutfit ? 'outfit' : 'inter';
	const [regular, bold] = await Promise.all([
		embedFontOnce(pdfDoc, family, 'regular'),
		embedFontOnce(pdfDoc, family, 'bold')
	]);
	return { regular, bold };
}

export async function drawImage(this_: any, img: Uint8Array, type: string, options: {}) {
	if (type === 'image/jpeg' || type === 'image/jpg')
		return this_.page.drawImage(await this_.pdfDoc.embedJpg(img), options);
	else if (type === 'image/png')
		return this_.page.drawImage(await this_.pdfDoc.embedPng(img), options);
}

export function drawText(this_: any, font: any, text: string, options: any, path: string[]) {
	this_.page.setFont(font);
	const { width: pageWidth } = this_.page.getSize();
	const textWidth = font.widthOfTextAtSize(text, options.size);
	if (pageWidth - 10 < textWidth) {
		addWarning({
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
	/** URL of the brand logo PNG; the UN emblem is not on the CDN and lives in `static/` */
	let brandLogo: string;
	let primaryColor: string;
	let conferenceName: string;
	switch (brand) {
		case 'MUN-SH':
			brandLogo = cdnProxyUrl(CDN_ASSETS.brandLogo['MUN-SH']);
			primaryColor = '#0089E3';
			conferenceName = `Schleswig-Holstein ${new Date().getFullYear()}`;
			break;
		case 'MUNBW':
			brandLogo = cdnProxyUrl(CDN_ASSETS.brandLogo.MUNBW);
			primaryColor = '#0C4695';
			conferenceName = `Baden-Württemberg ${new Date().getFullYear()}`;
			break;
		case 'DMUN':
			brandLogo = cdnProxyUrl(CDN_ASSETS.brandLogo.DMUN);
			primaryColor = '#01548F'; // DMUN-Blau
			conferenceName = ``;
			break;
		case 'UN':
			brandLogo = '/logo/un-logo.png';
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

export async function generatePDF(
	fileData: TableSchema,
	brand: Brand,
	type: PDFType,
	showTrimBorder: boolean = false,
	placardTemplate?: PlacardTemplateOptions,
	countryNameLanguage: CountryNameLanguage = 'deu'
) {
	// Resolve missing countryName and name fields before generation
	const resolvedData = resolveTableData(fileData, countryNameLanguage);

	resetGenerationProgress(resolvedData.length);
	resetWarnings();

	switch (type) {
		case 'PLACARD':
			return await generatePlacardPDF(resolvedData, brand, placardTemplate);
		case 'VERTICAL_BADGE':
			return await generateVerticalBadgePDF(resolvedData, brand, showTrimBorder);
		case 'HORIZONTAL_BADGE':
			return await generateHorizontalBadgePDF(resolvedData, brand, showTrimBorder);
		case 'FLAG':
			return await generateFlagPDF(resolvedData, showTrimBorder);
		default:
			throw new Error('PDF type not supported');
	}
}
