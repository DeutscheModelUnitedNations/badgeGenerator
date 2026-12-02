import type { Brand, CountryNameLanguage, PDFType, PlacardTemplateOptions } from './types';
import type { TableSchema } from './tableSchema';
import { noopReporter, type GenerationReporter } from './generationEvents';
import { resolveTableData } from './dataResolver';
import { generatePlacardPDF } from './placardGeneration';
import { generateVerticalBadgePDF } from './verticalBadgeGeneration';
import { generateHorizontalBadgePDF } from './horizontalBadgeGeneration';
import { generateFlagPDF } from './flagGeneration';
import { imposeOnA4 } from './imposition';

export interface GeneratePDFParams {
	fileData: TableSchema;
	brand: Brand;
	type: PDFType;
	showTrimBorder?: boolean;
	placardTemplate?: PlacardTemplateOptions;
	countryNameLanguage?: CountryNameLanguage;
	/** 'a4' arranges badges and flags on A4 sheets with cut marks (placards stay A4 pages) */
	sheetLayout?: 'single' | 'a4';
}

/**
 * Builds the PDF. Free of DOM and Svelte dependencies so it can run inside a
 * Web Worker (see `pdf.worker.ts`); progress and warnings go to `reporter`.
 */
export async function generatePDF(
	{
		fileData,
		brand,
		type,
		showTrimBorder = false,
		placardTemplate,
		countryNameLanguage = 'deu',
		sheetLayout = 'single'
	}: GeneratePDFParams,
	reporter: GenerationReporter = noopReporter
): Promise<Uint8Array> {
	const bytes = await generatePages(
		{ fileData, brand, type, showTrimBorder, placardTemplate, countryNameLanguage },
		reporter
	);
	return sheetLayout === 'a4' && type !== 'PLACARD' ? imposeOnA4(bytes) : bytes;
}

async function generatePages(
	{
		fileData,
		brand,
		type,
		showTrimBorder = false,
		placardTemplate,
		countryNameLanguage = 'deu'
	}: GeneratePDFParams,
	reporter: GenerationReporter
): Promise<Uint8Array> {
	// Resolve missing countryName and name fields before generation
	const resolvedData = resolveTableData(fileData, countryNameLanguage);

	switch (type) {
		case 'PLACARD':
			return await generatePlacardPDF(resolvedData, brand, reporter, placardTemplate);
		case 'VERTICAL_BADGE':
			return await generateVerticalBadgePDF(resolvedData, brand, reporter, showTrimBorder);
		case 'HORIZONTAL_BADGE':
			return await generateHorizontalBadgePDF(resolvedData, brand, reporter, showTrimBorder);
		case 'FLAG':
			return await generateFlagPDF(resolvedData, reporter, showTrimBorder);
		default:
			throw new Error('PDF type not supported');
	}
}
