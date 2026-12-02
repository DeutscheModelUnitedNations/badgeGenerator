import { describe, expect, it } from 'vitest';
import type { TableRow } from '$lib/tableSchema';
import { hasErrors, issuesByRow, validateRow, validateRows } from './rowValidation';

const issues = (row: TableRow, imageTitles?: Set<string>) =>
	validateRow(row, 0, { imageTitles }).map((i) => [i.field, i.severity]);

describe('validateRow', () => {
	it('accepts a complete row', () => {
		expect(issues({ name: 'Max', countryAlpha2Code: 'de', mediaConsentStatus: 'NOT_SET' })).toEqual(
			[]
		);
		expect(issues({ committee: 'Presse', alternativeImage: 'dmun', countryName: 'DMUN' })).toEqual(
			[]
		);
	});

	it.each<[string, TableRow, string[]]>([
		['no name or committee', { countryAlpha2Code: 'DE' }, ['name']],
		['no country or image', { name: 'Max' }, ['countryAlpha2Code']],
		[
			'code and image',
			{ name: 'Max', countryAlpha2Code: 'DE', alternativeImage: 'x' },
			['alternativeImage']
		],
		['unknown code', { name: 'Max', countryAlpha2Code: 'XX' }, ['countryAlpha2Code']],
		['image without name', { name: 'Max', alternativeImage: 'dmun' }, ['countryName']],
		[
			'bad media status',
			{ name: 'Max', countryAlpha2Code: 'DE', mediaConsentStatus: 'JA' as never },
			['mediaConsentStatus']
		]
	])('reports %s', (_, row, fields) => {
		expect(validateRow(row, 3).map((i) => i.field)).toEqual(fields);
		expect(validateRow(row, 3).every((i) => i.row === 3 && i.severity === 'error')).toBe(true);
	});

	it('checks images against the image list once it is known', () => {
		const row = { name: 'Max', alternativeImage: 'logo', countryName: 'Presse' };
		expect(issues(row)).toEqual([]);
		expect(issues(row, new Set(['logo']))).toEqual([]);
		expect(issues(row, new Set(['other']))).toEqual([['alternativeImage', 'error']]);
		expect(issues({ ...row, alternativeImage: 'DMUN.png' }, new Set())).toEqual([]);
	});
});

describe('validateRows', () => {
	it('warns about duplicate IDs and sorts by row', () => {
		const result = validateRows([
			{ name: 'A', countryAlpha2Code: 'DE', id: '1' },
			{ countryAlpha2Code: 'DE', id: '2' },
			{ name: 'C', countryAlpha2Code: 'FR', id: '1' }
		]);
		expect(result.map((i) => [i.row, i.field, i.severity])).toEqual([
			[0, 'id', 'warning'],
			[1, 'name', 'error'],
			[2, 'id', 'warning']
		]);
		expect(result[0].message).toContain('Zeilen 1, 3');

		const byRow = issuesByRow(result);
		expect(hasErrors(byRow.get(0))).toBe(false);
		expect(hasErrors(byRow.get(1))).toBe(true);
		expect(hasErrors(undefined)).toBe(false);
	});
});
