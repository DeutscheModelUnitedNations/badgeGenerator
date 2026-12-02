import { describe, expect, it } from 'vitest';
import {
	applySingleEntryParams,
	buildSingleEntry,
	canSubmitSingleEntry,
	singleEntryFormFromRow,
	emptySingleEntryForm,
	type SingleEntryForm
} from './singleEntry';

const form = (fields: Partial<SingleEntryForm>): SingleEntryForm => ({
	...emptySingleEntryForm(),
	...fields
});

describe('canSubmitSingleEntry', () => {
	it('needs a name or committee', () => {
		expect(canSubmitSingleEntry(form({ countryAlpha2Code: 'DE' }))).toBe(false);
		expect(canSubmitSingleEntry(form({ name: 'A', countryAlpha2Code: 'DE' }))).toBe(true);
		expect(canSubmitSingleEntry(form({ committee: 'GV', countryAlpha2Code: 'DE' }))).toBe(true);
	});

	it('needs a country code in country mode', () => {
		expect(canSubmitSingleEntry(form({ name: 'A' }))).toBe(false);
	});

	it('needs a display name and an image in image mode', () => {
		const base = { name: 'A', countryInputMode: 'image' as const };
		expect(canSubmitSingleEntry(form({ ...base, alternativeImage: 'logo' }))).toBe(false);
		expect(canSubmitSingleEntry(form({ ...base, countryName: 'X' }))).toBe(false);
		expect(
			canSubmitSingleEntry(form({ ...base, countryName: 'X', alternativeImage: 'logo' }))
		).toBe(true);
	});
});

describe('buildSingleEntry', () => {
	it('is undefined for an incomplete form', () => {
		expect(buildSingleEntry(form({}))).toBeUndefined();
	});

	it('builds a country row, preferring the trimmed override name', () => {
		expect(
			buildSingleEntry(
				form({
					name: 'Max',
					countryAlpha2Code: 'DE',
					countryName: 'Deutschland',
					countryNameOverride: ' Germany ',
					pronouns: 'er',
					id: '7',
					mediaConsentStatus: 'NOT_ALLOWED'
				})
			)
		).toEqual({
			name: 'Max',
			countryName: 'Germany',
			countryAlpha2Code: 'DE',
			alternativeImage: undefined,
			committee: undefined,
			pronouns: 'er',
			id: '7',
			mediaConsentStatus: 'NOT_ALLOWED'
		});
	});

	it('builds an image row and ignores country code and override', () => {
		expect(
			buildSingleEntry(
				form({
					committee: 'GV',
					countryInputMode: 'image',
					countryName: 'UN',
					alternativeImage: 'logo',
					countryAlpha2Code: 'DE',
					countryNameOverride: 'ignored'
				})
			)
		).toEqual({
			name: undefined,
			countryName: 'UN',
			countryAlpha2Code: undefined,
			alternativeImage: 'logo',
			committee: 'GV',
			pronouns: undefined,
			id: undefined,
			mediaConsentStatus: 'NOT_SET'
		});
	});
});

describe('applySingleEntryParams', () => {
	const empty = emptySingleEntryForm();

	it('keeps defaults for empty params', () => {
		expect(applySingleEntryParams(empty, {})).toEqual(empty);
	});

	it('copies text fields and a valid media consent status', () => {
		expect(
			applySingleEntryParams(empty, {
				name: 'Max',
				committee: 'GV',
				pronouns: 'er',
				id: '1',
				mediaConsentStatus: 'partially_allowed'
			})
		).toMatchObject({
			name: 'Max',
			committee: 'GV',
			pronouns: 'er',
			id: '1',
			mediaConsentStatus: 'PARTIALLY_ALLOWED'
		});
	});

	it('ignores an invalid media consent status', () => {
		expect(applySingleEntryParams(empty, { mediaConsentStatus: 'maybe' }).mediaConsentStatus).toBe(
			'NOT_SET'
		);
	});

	it('uses image mode for an alternative image', () => {
		expect(
			applySingleEntryParams(empty, { alternativeImage: 'logo', countryName: 'Club' })
		).toMatchObject({ countryInputMode: 'image', alternativeImage: 'logo', countryName: 'Club' });
		expect(applySingleEntryParams(empty, { alternativeImage: 'logo' }).countryName).toBe('');
	});

	it('resolves a country code and keeps a differing name as override', () => {
		expect(applySingleEntryParams(empty, { countryAlpha2Code: 'de' })).toMatchObject({
			countryAlpha2Code: 'DE',
			countryName: 'Deutschland',
			countryNameOverride: ''
		});
		expect(
			applySingleEntryParams(empty, { countryAlpha2Code: 'DE', countryName: 'Deutschland' })
				.countryNameOverride
		).toBe('');
		expect(
			applySingleEntryParams(empty, { countryAlpha2Code: 'un', countryName: 'UNO' })
		).toMatchObject({
			countryAlpha2Code: 'UN',
			countryName: 'Vereinte Nationen',
			countryNameOverride: 'UNO'
		});
	});

	it('keeps an unknown code without a resolved name', () => {
		expect(
			applySingleEntryParams(empty, { countryAlpha2Code: 'xx', countryName: 'X' })
		).toMatchObject({ countryAlpha2Code: 'XX', countryName: '', countryNameOverride: 'X' });
	});
});

describe('singleEntryFormFromRow', () => {
	it('opens an existing row in the form', () => {
		const row = {
			name: 'Max',
			countryAlpha2Code: 'FR',
			pronouns: 'er',
			mediaConsentStatus: 'NOT_ALLOWED' as const
		};
		expect(buildSingleEntry(singleEntryFormFromRow(row))).toMatchObject({
			...row,
			countryName: 'Frankreich'
		});
	});
});
