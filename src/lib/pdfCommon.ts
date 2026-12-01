import { rgb, type PDFDocument, type PDFFont } from 'pdf-lib';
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
				return await fetchUint8Array(`/logo/color/dmun.png`);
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
