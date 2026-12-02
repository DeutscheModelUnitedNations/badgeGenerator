import { describe, expect, it } from 'vitest';
import {
	applyMapping,
	countryCodeForName,
	guessMapping,
	isExactMapping,
	loadStoredMapping,
	mappingStorageKey,
	normalizeHeader,
	storeMapping,
	unmappedFields
} from './columnMapping';

class MemoryStorage {
	items = new Map<string, string>();
	getItem = (key: string) => this.items.get(key) ?? null;
	setItem = (key: string, value: string) => void this.items.set(key, value);
}
const memory = () => new MemoryStorage() as unknown as Storage;

describe('guessMapping', () => {
	it('recognises the canonical names', () => {
		const headers = ['name', 'committee', 'countryAlpha2Code', 'id'];
		const mapping = guessMapping(headers);
		expect(mapping).toEqual({
			name: 'name',
			committee: 'committee',
			countryAlpha2Code: 'countryAlpha2Code',
			id: 'id'
		});
		expect(isExactMapping(headers, mapping)).toBe(true);
	});

	it('recognises German and loosely named columns', () => {
		expect(
			guessMapping([
				'Vorname Nachname',
				'Gremium',
				'Land',
				'Länder-Code',
				'Fotoerlaubnis',
				'E-Mail'
			])
		).toEqual({
			'Vorname Nachname': 'name',
			Gremium: 'committee',
			Land: 'countryName',
			'Länder-Code': 'countryAlpha2Code',
			Fotoerlaubnis: 'mediaConsentStatus',
			'E-Mail': ''
		});
	});

	it.each([
		[['Teilnehmer-Name', 'ISO Land', 'Pronomen (optional)', 'Ausschuss/Gremium']],
		[['Given name', 'Family name', 'Country of delegation']]
	])('guesses from words in %j', (headers) => {
		expect(Object.values(guessMapping(headers)).every(Boolean)).toBe(true);
	});

	it('splits first and last name columns', () => {
		expect(guessMapping(['Vorname', 'Nachname'])).toEqual({
			Vorname: 'firstName',
			Nachname: 'lastName'
		});
	});

	it('assigns each field only once, preferring exact matches', () => {
		expect(guessMapping(['Name der Schule', 'Name'])).toEqual({
			'Name der Schule': '',
			Name: 'name'
		});
		expect(isExactMapping(['Name'], { Name: 'name' })).toBe(false);
		expect(isExactMapping([], {})).toBe(false);
	});
});

describe('applyMapping', () => {
	it('builds rows from the mapped columns', () => {
		const rows = applyMapping(
			{
				headers: ['Vorname', 'Nachname', 'Land', 'Medien', 'Notiz'],
				rows: [
					{
						Vorname: ' Max ',
						Nachname: 'Muster',
						Land: 'Frankreich',
						Medien: 'teilweise erlaubt',
						Notiz: 'x'
					},
					{ Vorname: '', Nachname: 'Solo', Land: 'de', Medien: 'allowed all', Notiz: '' },
					{ Vorname: 'A', Nachname: '', Land: 'Atlantis', Medien: 'vielleicht', Notiz: '' }
				]
			},
			{
				Vorname: 'firstName',
				Nachname: 'lastName',
				Land: 'countryName',
				Medien: 'mediaConsentStatus',
				Notiz: ''
			}
		);
		expect(rows).toEqual([
			{
				name: 'Max Muster',
				countryName: 'Frankreich',
				countryAlpha2Code: 'FR',
				mediaConsentStatus: 'PARTIALLY_ALLOWED'
			},
			{ name: 'Solo', countryAlpha2Code: 'DE', mediaConsentStatus: 'ALLOWED_ALL' },
			{ name: 'A', countryName: 'Atlantis', mediaConsentStatus: 'vielleicht' }
		]);
	});

	it('keeps a full name and an existing code or image', () => {
		const sheet = {
			headers: ['n', 'v', 'c', 'l', 'i'],
			rows: [
				{ n: 'Full', v: 'First', c: 'fr', l: 'Spanien', i: '' },
				{ n: 'B', v: '', c: '', l: 'Presse', i: 'logo' }
			]
		};
		expect(
			applyMapping(sheet, {
				n: 'name',
				v: 'firstName',
				c: 'countryAlpha2Code',
				l: 'countryName',
				i: 'alternativeImage'
			})
		).toEqual([
			{ name: 'Full', countryAlpha2Code: 'FR', countryName: 'Spanien' },
			{ name: 'B', countryName: 'Presse', alternativeImage: 'logo' }
		]);
	});
});

describe('countryCodeForName', () => {
	it.each([
		['Frankreich', 'FR'],
		['france', 'FR'],
		['Côte d’Ivoire', 'CI'],
		['Südkorea', 'KR'],
		['Vereinte Nationen', 'UN'],
		['Atlantis', undefined]
	])('%s → %s', (name, code) => {
		expect(countryCodeForName(name)).toBe(code);
	});
});

describe('unmappedFields / normalizeHeader', () => {
	it('counts name parts as the name', () => {
		const missing = unmappedFields({ a: 'firstName', b: 'countryAlpha2Code' });
		expect(missing).not.toContain('name');
		expect(missing).not.toContain('countryAlpha2Code');
		expect(missing).toContain('committee');
	});

	it('normalises headers', () => {
		expect(normalizeHeader(' Country-Code (ISO) ')).toBe('countrycodeiso');
	});
});

describe('stored mappings', () => {
	it('remembers a mapping for the same headers in any order', () => {
		const storage = memory();
		storeMapping(storage, ['B', 'A'], { A: 'name', B: '' });
		expect(loadStoredMapping(storage, ['A', 'B'])).toEqual({ A: 'name', B: '' });
		expect(mappingStorageKey(['A', 'B'])).toBe(mappingStorageKey(['B', 'A']));
	});

	it('ignores missing, broken or outdated entries', () => {
		const storage = memory();
		expect(loadStoredMapping(storage, ['A'])).toBeUndefined();
		storage.setItem(mappingStorageKey(['A']), '{broken');
		expect(loadStoredMapping(storage, ['A'])).toBeUndefined();
		storage.setItem(mappingStorageKey(['A']), '{"B":"name"}');
		expect(loadStoredMapping(storage, ['A'])).toBeUndefined();
	});

	it('does not fail when storage is full', () => {
		const storage = {
			setItem: () => {
				throw new Error('QuotaExceeded');
			}
		} as unknown as Storage;
		expect(() => storeMapping(storage, ['A'], { A: 'name' })).not.toThrow();
	});
});

describe('mappingHints', () => {
	it('warns about missing names and countries', async () => {
		const { mappingHints } = await import('./columnMapping');
		const all = [
			'name',
			'committee',
			'countryAlpha2Code',
			'alternativeImage',
			'countryName'
		] as const;
		expect(mappingHints([...all]).map((h) => h.level)).toEqual(['warning', 'warning']);
		expect(mappingHints(['countryAlpha2Code', 'alternativeImage']).map((h) => h.level)).toEqual([
			'info'
		]);
		expect(mappingHints([])).toEqual([]);
	});
});
