import { downloadUrl } from './format';

interface TemplateColumn {
	key: string;
	label: string;
	description: string;
	/** Selected when the page loads */
	default: boolean;
}

export const templateColumns: TemplateColumn[] = [
	{
		key: 'name',
		label: 'Name',
		description: 'Name der Person (oder Ausschuss wenn leer)',
		default: true
	},
	{
		key: 'committee',
		label: 'Ausschuss',
		description: 'Wird als Name verwendet, wenn kein Name angegeben',
		default: true
	},
	{
		key: 'countryAlpha2Code',
		label: 'Ländercode',
		description: 'ISO 3166-1 Alpha-2 (z.B. "DE") oder "UN"',
		default: true
	},
	{
		key: 'countryName',
		label: 'Ländername',
		description: 'Anzeigename (automatisch aus Code wenn leer)',
		default: false
	},
	{
		key: 'alternativeImage',
		label: 'Alternatives Bild',
		description: 'Bildname aus Bilderliste statt Flagge',
		default: false
	},
	{ key: 'pronouns', label: 'Pronomen', description: 'z.B. "sie/ihr", "er/ihm"', default: false },
	{ key: 'id', label: 'ID', description: 'Eindeutige ID für Barcode', default: false },
	{
		key: 'mediaConsentStatus',
		label: 'Medienfreigabe',
		description: 'ALLOWED_ALL, PARTIALLY_ALLOWED, NOT_ALLOWED, NOT_SET',
		default: false
	}
];

/** CSV with the selected columns (in template order) and one empty row. */
export function buildTemplateCsv(selected: ReadonlySet<string>): string {
	const headers = templateColumns.filter((c) => selected.has(c.key)).map((c) => c.key);
	return headers.join(',') + '\n' + headers.map(() => '').join(',') + '\n';
}

export function downloadTemplateCsv(selected: ReadonlySet<string>) {
	const blob = new Blob([buildTemplateCsv(selected)], { type: 'text/csv;charset=utf-8;' });
	const url = URL.createObjectURL(blob);
	downloadUrl(url, 'template.csv');
	URL.revokeObjectURL(url);
}
