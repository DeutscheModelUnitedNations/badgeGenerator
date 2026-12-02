import type { TableRow } from '$lib/tableSchema';

/** A column of the dataset, as it appears in source files and in the review table. */
export type FieldKey = keyof TableRow;

interface FieldInfo {
	key: FieldKey;
	label: string;
	/** Header spellings recognised when mapping a file's columns (compared normalised) */
	aliases: string[];
}

/** All data fields, in display order. */
export const FIELDS: FieldInfo[] = [
	{
		key: 'name',
		label: 'Name',
		aliases: [
			'name',
			'vollername',
			'fullname',
			'teilnehmer',
			'teilnehmerin',
			'person',
			'delegierte',
			'delegierter'
		]
	},
	{
		key: 'committee',
		label: 'Ausschuss',
		aliases: ['committee', 'ausschuss', 'gremium', 'gremien', 'rolle', 'role', 'funktion']
	},
	{
		key: 'countryAlpha2Code',
		label: 'Ländercode',
		aliases: [
			'countryalpha2code',
			'alpha2',
			'alpha2code',
			'iso',
			'isocode',
			'iso2',
			'countrycode',
			'ländercode',
			'laendercode',
			'code',
			'cca2'
		]
	},
	{
		key: 'countryName',
		label: 'Ländername',
		aliases: [
			'countryname',
			'country',
			'land',
			'ländername',
			'laendername',
			'staat',
			'delegation',
			'nation',
			'anzeigename'
		]
	},
	{
		key: 'alternativeImage',
		label: 'Bild',
		aliases: ['alternativeimage', 'image', 'bild', 'logo', 'grafik']
	},
	{ key: 'pronouns', label: 'Pronomen', aliases: ['pronouns', 'pronomen', 'pronoun'] },
	{ key: 'id', label: 'ID', aliases: ['id', 'nummer', 'nr', 'barcode', 'teilnehmerid', 'userid'] },
	{
		key: 'mediaConsentStatus',
		label: 'Medienfreigabe',
		aliases: [
			'mediaconsentstatus',
			'mediaconsent',
			'medienfreigabe',
			'fotoerlaubnis',
			'fotofreigabe',
			'medien'
		]
	}
];

export function fieldLabel(key: FieldKey): string {
	return FIELDS.find((f) => f.key === key)?.label ?? key;
}

export const MEDIA_CONSENT_OPTIONS = [
	{ value: 'NOT_SET', label: 'Nicht festgelegt' },
	{ value: 'ALLOWED_ALL', label: 'Vollständig erlaubt' },
	{ value: 'PARTIALLY_ALLOWED', label: 'Teilweise erlaubt' },
	{ value: 'NOT_ALLOWED', label: 'Nicht erlaubt' }
] as const;

export type MediaConsentStatus = (typeof MEDIA_CONSENT_OPTIONS)[number]['value'];
