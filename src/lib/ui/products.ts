import { itemsPerSheet } from '$lib/imposition';
import type { Brand, PDFType } from '$lib/types';

interface ProductInfo {
	type: PDFType;
	title: string;
	/** One line describing what it is used for */
	description: string;
	/** Printed size */
	format: string;
	/** Width/height of the page, for the preview illustration */
	aspect: number;
	icon: string;
	/** Used in file names */
	fileStem: string;
	usesBrand: boolean;
	usesTrimBorder: boolean;
	usesTemplate: boolean;
	/** Can be arranged on A4 sheets with cut marks */
	usesSheetLayout: boolean;
	/** Hints when printing one page per item */
	printHints: string[];
	/** Page size in points, for the A4 sheet layout */
	pageSize: [number, number];
}

export const PRODUCTS: ProductInfo[] = [
	{
		type: 'PLACARD',
		pageSize: [841.89, 595.28],
		title: 'Länderschild',
		description: 'Aufstellschild für den Tisch, wird in der Mitte gefaltet.',
		format: 'A4 quer',
		aspect: 297 / 210,
		icon: 'ph-signpost',
		fileStem: 'Laenderschilder',
		usesBrand: true,
		usesTrimBorder: false,
		usesTemplate: true,
		usesSheetLayout: false,
		printHints: [
			'Auf A4 im Querformat drucken, Skalierung „Tatsächliche Größe“ / 100 %.',
			'Dickeres Papier (160–200 g/m²) steht besser auf dem Tisch.',
			'Entlang der Mittellinie falten.'
		]
	},
	{
		type: 'VERTICAL_BADGE',
		pageSize: [155.91, 241],
		title: 'Namensschild hochkant',
		description: 'Für Lanyards und Ausweishüllen im Hochformat.',
		format: '55 × 85 mm',
		aspect: 55 / 85,
		icon: 'ph-identification-badge',
		fileStem: 'Namensschilder-hochkant',
		usesBrand: true,
		usesTrimBorder: true,
		usesTemplate: false,
		usesSheetLayout: true,
		printHints: ['Eine Seite pro Schild – für Kartendrucker oder vorgestanzte Bögen.']
	},
	{
		type: 'HORIZONTAL_BADGE',
		pageSize: [241, 155.91],
		title: 'Namensschild quer',
		description: 'Für Anstecker und Ausweishüllen im Querformat.',
		format: '85 × 55 mm',
		aspect: 85 / 55,
		icon: 'ph-identification-card',
		fileStem: 'Namensschilder-quer',
		usesBrand: true,
		usesTrimBorder: true,
		usesTemplate: false,
		usesSheetLayout: true,
		printHints: ['Eine Seite pro Schild – für Kartendrucker oder vorgestanzte Bögen.']
	},
	{
		type: 'FLAG',
		pageSize: [207.88, 155.91],
		title: 'Flagge',
		description: 'Nur die Flagge bzw. das Bild, randlos – z. B. für Tischfähnchen.',
		format: '73 × 55 mm',
		aspect: 4 / 3,
		icon: 'ph-flag',
		fileStem: 'Flaggen',
		usesBrand: false,
		usesTrimBorder: true,
		usesTemplate: false,
		usesSheetLayout: true,
		printHints: ['Eine Seite pro Flagge, randlos.']
	}
];

export function productInfo(type: PDFType): ProductInfo {
	return PRODUCTS.find((p) => p.type === type) ?? PRODUCTS[0];
}

export const BRANDS: { value: Brand; title: string; subtitle: string }[] = [
	{ value: 'MUN-SH', title: 'MUN-SH', subtitle: 'Model United Nations Schleswig-Holstein' },
	{ value: 'MUNBW', title: 'MUNBW', subtitle: 'Model United Nations Baden-Württemberg' },
	{ value: 'DMUN', title: 'DMUN', subtitle: 'Deutsche Model United Nations' },
	{ value: 'UN', title: 'United Nations', subtitle: 'Neutral mit UN-Emblem' }
];

/** "Laenderschilder_MUNBW_2026-12-01.pdf" – type, brand (if it applies) and date. */
export function productFilename(type: PDFType, brand: Brand, date = new Date()): string {
	const product = productInfo(type);
	const day = date.toISOString().slice(0, 10);
	const parts = [product.fileStem, product.usesBrand ? brand : undefined, day].filter(Boolean);
	return `${parts.join('_')}.pdf`;
}

/** Products in the canonical order, for a stable generation order. */
export function sortProducts(types: PDFType[]): PDFType[] {
	return PRODUCTS.map((p) => p.type).filter((t) => types.includes(t));
}

export type SheetLayout = 'single' | 'a4';

const SCALE_HINT = 'Skalierung „Tatsächliche Größe“ / 100 % – nicht „An Seite anpassen“.';

interface PrintOptions {
	layout: SheetLayout;
	/** Placard template adds a back page after every placard */
	hasBackPage?: boolean;
}

/** What to keep in mind when printing this product with these options. */
export function printHints(type: PDFType, { layout, hasBackPage }: PrintOptions): string[] {
	const product = productInfo(type);
	if (!product.usesSheetLayout) {
		return hasBackPage
			? [
					...product.printHints,
					'Beidseitig (Duplex) drucken: Auf jedes Schild folgt seine Rückseite.'
				]
			: product.printHints;
	}
	if (layout === 'a4') {
		return [
			SCALE_HINT,
			`${itemsPerSheetFor(type)} pro A4-Seite.`,
			'Entlang der Schnittmarken am Rand schneiden – am schnellsten mit einer Hebelschneidemaschine.'
		];
	}
	return [SCALE_HINT, ...product.printHints];
}

/** How many items of this product fit on one A4 sheet. */
export function itemsPerSheetFor(type: PDFType): number {
	return itemsPerSheet(...productInfo(type).pageSize);
}
