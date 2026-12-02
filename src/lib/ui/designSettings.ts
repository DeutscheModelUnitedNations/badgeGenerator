import type { Brand, CountryNameLanguage, PDFType, PlacardTemplateMode } from '$lib/types';
import type { GeneratePDFParams } from '$lib/generatePDF';
import type { TableRow } from '$lib/tableSchema';
import { placardTemplateOptions, type TemplateState } from './placardTemplate';
import { BRANDS, PRODUCTS, type SheetLayout } from './products';

/** Everything chosen in the design step (remembered across visits). */
export interface DesignSettings {
	types: PDFType[];
	brand: Brand;
	showTrimBorder: boolean;
	countryNameLanguage: CountryNameLanguage;
	sheetLayout: SheetLayout;
}

export const DEFAULT_DESIGN: DesignSettings = {
	types: ['PLACARD'],
	brand: 'MUN-SH',
	showTrimBorder: false,
	countryNameLanguage: 'deu',
	sheetLayout: 'single'
};

const DESIGN_KEY = 'badge-generator-design';

const isOneOf = <T>(values: readonly T[], value: unknown): value is T =>
	values.includes(value as T);

/** Stored settings, falling back to the defaults for anything missing or invalid. */
export function loadDesign(storage: Storage | undefined): DesignSettings {
	let stored: Partial<DesignSettings> = {};
	try {
		stored = JSON.parse(storage?.getItem(DESIGN_KEY) ?? '{}') ?? {};
	} catch {
		// Unreadable: start from the defaults
	}
	const productTypes = PRODUCTS.map((p) => p.type);
	const types = Array.isArray(stored.types)
		? stored.types.filter((t) => isOneOf(productTypes, t))
		: [];
	return {
		types: types.length > 0 ? types : DEFAULT_DESIGN.types,
		brand: isOneOf(
			BRANDS.map((b) => b.value),
			stored.brand
		)
			? stored.brand
			: DEFAULT_DESIGN.brand,
		showTrimBorder: stored.showTrimBorder === true,
		countryNameLanguage:
			typeof stored.countryNameLanguage === 'string'
				? stored.countryNameLanguage
				: DEFAULT_DESIGN.countryNameLanguage,
		sheetLayout: stored.sheetLayout === 'a4' ? 'a4' : 'single'
	};
}

export function saveDesign(storage: Storage | undefined, design: DesignSettings): void {
	try {
		storage?.setItem(DESIGN_KEY, JSON.stringify(design));
	} catch {
		// Remembering the settings is only a convenience
	}
}

/** The placard template as chosen in the design step. */
export interface TemplateChoice {
	state: TemplateState;
	mode: PlacardTemplateMode;
}

/** Generator parameters for one product. */
export function generationParams(
	type: PDFType,
	rows: TableRow[],
	design: DesignSettings,
	template: TemplateChoice,
	sheetLayout: SheetLayout = design.sheetLayout
): GeneratePDFParams {
	return {
		fileData: rows,
		type,
		brand: design.brand,
		showTrimBorder: design.showTrimBorder,
		countryNameLanguage: design.countryNameLanguage,
		placardTemplate: placardTemplateOptions(type, template.state, template.mode),
		sheetLayout
	};
}

/** Rows whose country name is filled in automatically (and so depends on the language). */
export function rowsWithAutoCountryName(rows: TableRow[]): number {
	return rows.filter((r) => r.countryAlpha2Code && !r.countryName).length;
}
