import { isValidCountryCode, type TableRow } from '$lib/tableSchema';
import { MEDIA_CONSENT_OPTIONS, type FieldKey } from './fields';

type IssueSeverity = 'error' | 'warning';

/** A problem with one row, shown at the cell of `field`. */
export interface RowIssue {
	/** Index of the row in the dataset */
	row: number;
	field: FieldKey;
	severity: IssueSeverity;
	message: string;
}

interface ValidationContext {
	/** Titles in the image list; undefined while unknown (then images are not checked) */
	imageTitles?: ReadonlySet<string>;
}

/** Built-in alternative images that are not stored in the image list. */
const isBuiltInImage = (title: string) => title.toLowerCase().startsWith('dmun');

type Check = (row: TableRow, ctx: ValidationContext) => Omit<RowIssue, 'row'> | undefined;

const error = (field: FieldKey, message: string) => ({
	field,
	message,
	severity: 'error' as const
});

const CHECKS: Check[] = [
	(row) =>
		!row.name && !row.committee
			? error('name', 'Name oder Ausschuss angeben – sonst steht nichts auf dem Schild.')
			: undefined,
	(row) =>
		!row.countryAlpha2Code && !row.alternativeImage
			? error(
					'countryAlpha2Code',
					'Ländercode (z. B. DE) oder ein Bild aus der Bilderliste angeben.'
				)
			: undefined,
	(row) =>
		row.countryAlpha2Code && row.alternativeImage
			? error(
					'alternativeImage',
					'Entweder Ländercode oder Bild – nicht beides. Eines der Felder leeren.'
				)
			: undefined,
	(row) =>
		row.countryAlpha2Code && !isValidCountryCode(row.countryAlpha2Code)
			? error(
					'countryAlpha2Code',
					`„${row.countryAlpha2Code}“ ist kein gültiger Ländercode. Zwei Buchstaben nach ISO 3166-1 (z. B. FR) oder UN.`
				)
			: undefined,
	(row) =>
		row.alternativeImage && !row.countryAlpha2Code && !row.countryName
			? error('countryName', 'Bei einem Bild wird ein Ländername (Anzeigename) benötigt.')
			: undefined,
	(row, { imageTitles }) =>
		row.alternativeImage &&
		imageTitles &&
		!isBuiltInImage(row.alternativeImage) &&
		!imageTitles.has(row.alternativeImage)
			? error(
					'alternativeImage',
					`Bild „${row.alternativeImage}“ gibt es nicht in der Bilderliste. Dort hochladen oder den Namen korrigieren.`
				)
			: undefined,
	(row) =>
		row.mediaConsentStatus && !MEDIA_CONSENT_OPTIONS.some((o) => o.value === row.mediaConsentStatus)
			? error(
					'mediaConsentStatus',
					`„${row.mediaConsentStatus}“ ist kein gültiger Wert. Erlaubt: ALLOWED_ALL, PARTIALLY_ALLOWED, NOT_ALLOWED, NOT_SET.`
				)
			: undefined
];

export function validateRow(row: TableRow, index: number, ctx: ValidationContext = {}): RowIssue[] {
	return CHECKS.flatMap((check) => {
		const issue = check(row, ctx);
		return issue ? [{ ...issue, row: index }] : [];
	});
}

/** Rows sharing an ID get a warning: barcodes would be ambiguous. */
function duplicateIdWarnings(rows: TableRow[]): RowIssue[] {
	const byId = new Map<string, number[]>();
	rows.forEach((row, index) => {
		if (row.id) byId.set(row.id, [...(byId.get(row.id) ?? []), index]);
	});
	return [...byId.values()]
		.filter((indices) => indices.length > 1)
		.flatMap((indices) =>
			indices.map((row) => ({
				row,
				field: 'id' as const,
				severity: 'warning' as const,
				message: `Die ID kommt ${indices.length}× vor (Zeilen ${indices.map((i) => i + 1).join(', ')}).`
			}))
		);
}

/** All issues of the dataset, ordered by row. */
export function validateRows(rows: TableRow[], ctx: ValidationContext = {}): RowIssue[] {
	return [...rows.flatMap((row, i) => validateRow(row, i, ctx)), ...duplicateIdWarnings(rows)].sort(
		(a, b) => a.row - b.row
	);
}

/** Issues grouped by row index. */
export function issuesByRow(issues: RowIssue[]): Map<number, RowIssue[]> {
	const map = new Map<number, RowIssue[]>();
	for (const issue of issues) map.set(issue.row, [...(map.get(issue.row) ?? []), issue]);
	return map;
}

export const hasErrors = (issues: RowIssue[] | undefined) =>
	!!issues?.some((issue) => issue.severity === 'error');
