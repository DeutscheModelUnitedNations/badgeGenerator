import WorldCountries from '@deutschemodelunitednations/world-countries';
import { isValidCountryCode, type TableRow, type TableSchema } from '$lib/tableSchema';
import { FIELDS, MEDIA_CONSENT_OPTIONS, type FieldKey } from './fields';

/** Name parts in separate columns; joined into `name` ("Vorname Nachname"). */
type NamePart = 'firstName' | 'lastName';

/** What a column can be mapped to: a data field, a name part, or '' to ignore it. */
export type ColumnTarget = FieldKey | NamePart | '';

/** Source column header → target. */
export type ColumnMapping = Record<string, ColumnTarget>;

export const NAME_PARTS: { key: NamePart; label: string }[] = [
	{ key: 'firstName', label: 'Vorname (wird mit Nachname verbunden)' },
	{ key: 'lastName', label: 'Nachname (wird mit Vorname verbunden)' }
];

/** A parsed spreadsheet: the header row and the data rows as text. */
export interface RawSheet {
	headers: string[];
	rows: Record<string, string>[];
}

/** Lower case without spaces, dashes, underscores and dots ("Country-Code" → "countrycode"). */
export function normalizeHeader(header: string): string {
	return header.toLowerCase().replace(/[\s_\-.:/()]+/g, '');
}

const ALIAS_TO_FIELD = new Map<string, ColumnTarget>([
	...FIELDS.flatMap((field) => field.aliases.map((alias) => [alias, field.key] as const)),
	...['vorname', 'firstname', 'givenname', 'rufname'].map((a) => [a, 'firstName'] as const),
	...['nachname', 'lastname', 'familienname', 'surname'].map((a) => [a, 'lastName'] as const)
]);

/** Guess for headers that are no exact alias, from the words they contain. */
function guessByWords(normalized: string): ColumnTarget {
	const has = (...words: string[]) => words.some((w) => normalized.includes(w));
	if (has('vorname', 'firstname') && has('nachname', 'lastname')) return 'name';
	if (has('vorname', 'firstname')) return 'firstName';
	if (has('nachname', 'lastname', 'familienname')) return 'lastName';
	if (has('land', 'country', 'staat', 'delegation')) {
		return has('code', 'iso', 'kürzel', 'kuerzel') ? 'countryAlpha2Code' : 'countryName';
	}
	if (has('ausschuss', 'gremium', 'committee')) return 'committee';
	if (has('pronom')) return 'pronouns';
	if (has('medien', 'foto', 'media', 'consent')) return 'mediaConsentStatus';
	if (has('name')) return 'name';
	return '';
}

/** Best guess for each header; a target is assigned to at most one column. */
export function guessMapping(headers: string[]): ColumnMapping {
	const used = new Set<ColumnTarget>();
	const mapping: ColumnMapping = {};
	const guesses = headers.map((header) => {
		const normalized = normalizeHeader(header);
		return { header, exact: ALIAS_TO_FIELD.get(normalized), loose: guessByWords(normalized) };
	});
	// Exact matches first, so a loose guess cannot take their field
	for (const { header, exact } of guesses) {
		if (exact && !used.has(exact)) {
			mapping[header] = exact;
			used.add(exact);
		}
	}
	for (const { header, loose } of guesses) {
		if (header in mapping) continue;
		mapping[header] = loose && !used.has(loose) ? loose : '';
		if (loose) used.add(loose);
	}
	return Object.fromEntries(headers.map((h) => [h, mapping[h]]));
}

/** True when every column already carries its field's exact name, so nothing needs confirming. */
export function isExactMapping(headers: string[], mapping: ColumnMapping): boolean {
	return headers.length > 0 && headers.every((header) => mapping[header] === header);
}

/** Fields that no column is mapped to (name parts count as name). */
export function unmappedFields(mapping: ColumnMapping): FieldKey[] {
	const mapped = new Set(
		Object.values(mapping).map((t) => (t === 'firstName' || t === 'lastName' ? 'name' : t))
	);
	return FIELDS.map((f) => f.key).filter((key) => !mapped.has(key));
}

/** Accepts the API values in any case as well as the German labels ("Teilweise erlaubt"). */
function normalizeMediaConsent(value: string): string {
	const upper = value.toUpperCase().replace(/[\s-]+/g, '_');
	const option = MEDIA_CONSENT_OPTIONS.find(
		(o) => o.value === upper || o.label.toLowerCase() === value.toLowerCase()
	);
	return option?.value ?? value;
}

function normalizeValue(field: ColumnTarget, value: string): string {
	if (field === 'countryAlpha2Code') return value.toUpperCase();
	if (field === 'mediaConsentStatus') return normalizeMediaConsent(value);
	return value;
}

/** Lower case without accents, for comparing country names. */
const foldName = (name: string) =>
	name
		.toLowerCase()
		.normalize('NFD')
		.replace(/[\u0300-\u036f]/g, '')
		.replace(/ß/g, 'ss')
		.replace(/[’‘`´]/g, "'")
		.trim();

let countryCodesByName: Map<string, string> | undefined;

/** Alpha-2 code of a country name in any language of world-countries ("Frankreich" → "FR"). */
export function countryCodeForName(name: string): string | undefined {
	countryCodesByName ??= new Map(
		WorldCountries.flatMap((c) =>
			[
				c.name.common,
				c.name.official,
				...Object.values(c.translations).flatMap((t) => [t.common, t.official]),
				...Object.values(c.name.native ?? {}).flatMap((n) => [n.common, n.official]),
				...(c.altSpellings ?? []).filter((s) => s.length > 3)
			]
				.filter(Boolean)
				.map((n) => [foldName(n), c.cca2] as const)
		).concat([
			['vereinte nationen', 'UN'],
			['united nations', 'UN']
		])
	);
	return countryCodesByName.get(foldName(name));
}

/**
 * Fills in a missing country code: from a "country name" that is actually a
 * code ("FR"), or from a known country name ("Frankreich").
 */
function completeCountry(row: Record<string, string>): void {
	if (row.countryAlpha2Code || row.alternativeImage || !row.countryName) return;
	const name = row.countryName;
	if (name.length === 2 && isValidCountryCode(name)) {
		row.countryAlpha2Code = name.toUpperCase();
		delete row.countryName;
		return;
	}
	const code = countryCodeForName(name);
	if (code) row.countryAlpha2Code = code;
}

/** "Vorname" and "Nachname" columns become the name (unless a full name column exists). */
function joinNameParts(row: Record<string, string>): void {
	const parts = [row.firstName, row.lastName].filter(Boolean);
	delete row.firstName;
	delete row.lastName;
	if (!row.name && parts.length > 0) row.name = parts.join(' ');
}

/** Turns raw rows into dataset rows: trims values, drops empty ones and ignored columns. */
export function applyMapping(sheet: RawSheet, mapping: ColumnMapping): TableSchema {
	return sheet.rows.map((raw) => {
		const row: Record<string, string> = {};
		for (const header of sheet.headers) {
			const field = mapping[header];
			const value = String(raw[header] ?? '').trim();
			if (field && value) row[field] = normalizeValue(field, value);
		}
		joinNameParts(row);
		completeCountry(row);
		return row as TableRow;
	});
}

/** localStorage key remembering a confirmed mapping for exactly this set of headers. */
export function mappingStorageKey(headers: string[]): string {
	return `badge-generator-mapping:${[...headers].sort().join('|')}`;
}

/** A remembered mapping for these headers, if one was stored and still fits. */
export function loadStoredMapping(storage: Storage, headers: string[]): ColumnMapping | undefined {
	try {
		const stored = JSON.parse(storage.getItem(mappingStorageKey(headers)) ?? 'null');
		if (!stored || headers.some((h) => !(h in stored))) return undefined;
		return stored as ColumnMapping;
	} catch {
		return undefined;
	}
}

export function storeMapping(storage: Storage, headers: string[], mapping: ColumnMapping): void {
	try {
		storage.setItem(mappingStorageKey(headers), JSON.stringify(mapping));
	} catch {
		// Storage full or blocked: remembering the mapping is only a convenience
	}
}

/** Warnings about important data that no column provides. */
export function mappingHints(missing: FieldKey[]): { level: 'warning' | 'info'; text: string }[] {
	const lacks = (...fields: FieldKey[]) => fields.every((f) => missing.includes(f));
	const hints: { level: 'warning' | 'info'; text: string }[] = [];
	if (lacks('name', 'committee')) {
		hints.push({
			level: 'warning',
			text: 'Keine Spalte ist als Name oder Ausschuss zugeordnet – die Schilder blieben leer.'
		});
	}
	if (lacks('countryAlpha2Code', 'alternativeImage', 'countryName')) {
		hints.push({
			level: 'warning',
			text: 'Keine Spalte ist als Ländercode, Ländername oder Bild zugeordnet.'
		});
	} else if (lacks('countryAlpha2Code', 'alternativeImage')) {
		hints.push({
			level: 'info',
			text: 'Ohne Ländercode werden Flaggen nur gedruckt, wenn der Ländername erkannt wird (z. B. „Frankreich“). Fehlende Codes kannst du im nächsten Schritt ergänzen.'
		});
	}
	return hints;
}
