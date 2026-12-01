import { PDFDocument } from 'pdf-lib';
import type { PDFType, PlacardTemplateMode, PlacardTemplateOptions } from '$lib/types';

/** The uploaded placard template as shown in the UI */
export interface TemplateState {
	file: File | null;
	bytes: Uint8Array | null;
	pageCount: number;
	error: string | null;
}

export const emptyTemplateState = (error: string | null = null): TemplateState => ({
	file: null,
	bytes: null,
	pageCount: 0,
	error
});

type TemplatePdf =
	| { file: File; bytes: Uint8Array; pageCount: number; error?: undefined }
	| { error: string };

/** Reads and validates an uploaded placard template PDF. */
async function readTemplatePdf(file: File): Promise<TemplatePdf> {
	if (file.type !== 'application/pdf') return { error: 'Bitte eine PDF-Datei hochladen.' };
	try {
		const bytes = new Uint8Array(await file.arrayBuffer());
		const pageCount = (await PDFDocument.load(bytes)).getPageCount();
		return { file, bytes, pageCount };
	} catch {
		return {
			error: 'Die PDF-Datei konnte nicht gelesen werden. Bitte eine gültige PDF-Datei hochladen.'
		};
	}
}

/** UI state for a newly selected template file (undefined when the selection was cleared). */
export async function loadTemplate(file: File | undefined): Promise<TemplateState> {
	if (!file) return emptyTemplateState();
	const template = await readTemplatePdf(file);
	if (template.error !== undefined) return emptyTemplateState(template.error);
	return { ...template, error: null };
}

/** "Beides" needs a front and a back page. */
function isTemplateModeInvalid(mode: PlacardTemplateMode, pageCount: number): boolean {
	return mode === 'both' && pageCount > 0 && pageCount < 2;
}

/** Template options for the generator, if a usable template is loaded for placards. */
export function placardTemplateOptions(
	type: PDFType,
	template: TemplateState,
	mode: PlacardTemplateMode
): PlacardTemplateOptions | undefined {
	const { bytes, pageCount } = template;
	if (type !== 'PLACARD' || !bytes || isTemplateModeInvalid(mode, pageCount)) return undefined;
	return { templateBytes: bytes, mode };
}

const DOWNLOAD_FILENAMES: Record<PDFType, string> = {
	PLACARD: 'placards.pdf',
	VERTICAL_BADGE: 'vertical-badges.pdf',
	HORIZONTAL_BADGE: 'horizontal-badges.pdf',
	FLAG: 'flag-pages.pdf'
};

export function downloadFilename(type: PDFType): string {
	return DOWNLOAD_FILENAMES[type];
}
