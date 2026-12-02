import { describe, expect, it } from 'vitest';
import {
	committees,
	filterRows,
	duplicateRow,
	matchesRow,
	rowLabel,
	rowsToCsv,
	toDataRows,
	withField
} from './dataset';

describe('dataset rows', () => {
	it('wraps rows with unique keys, selected by default', () => {
		const rows = toDataRows([{ name: 'A' }, { name: 'B' }]);
		expect(rows.map((r) => r.selected)).toEqual([true, true]);
		expect(new Set(rows.map((r) => r.key)).size).toBe(2);
		const copy = duplicateRow(rows[0]);
		expect(copy.key).not.toBe(rows[0].key);
		expect(copy.data).toEqual(rows[0].data);
		expect(copy.data).not.toBe(rows[0].data);
	});

	it('sets and clears fields', () => {
		expect(withField({ name: 'A' }, 'countryAlpha2Code', ' de ')).toEqual({
			name: 'A',
			countryAlpha2Code: 'DE'
		});
		expect(withField({ name: 'A', pronouns: 'er' }, 'pronouns', '  ')).toEqual({ name: 'A' });
	});

	it('searches all fields', () => {
		const row = { name: 'Max', committee: 'Sicherheitsrat', countryAlpha2Code: 'FR' };
		expect(matchesRow(row, 'sicher')).toBe(true);
		expect(matchesRow(row, ' fr ')).toBe(true);
		expect(matchesRow(row, 'xyz')).toBe(false);
		expect(matchesRow(row, '')).toBe(true);
	});

	it('lists committees', () => {
		const rows = toDataRows([{ committee: 'WiSo' }, { committee: 'GV' }, {}, { committee: 'GV' }]);
		expect(committees(rows)).toEqual(['GV', 'WiSo']);
	});

	it('exports the used columns as CSV', () => {
		expect(
			rowsToCsv([
				{ name: 'Doe, John', countryAlpha2Code: 'US' },
				{ name: 'Say "hi"', pronouns: 'er' }
			])
		).toBe('name,countryAlpha2Code,pronouns\n"Doe, John",US,\n"Say ""hi""",,er\n');
	});

	it('labels rows', () => {
		expect(rowLabel({ name: 'Max', countryAlpha2Code: 'DE' })).toBe('Max · DE');
		expect(rowLabel({ committee: 'Presse', alternativeImage: 'logo' })).toBe('Presse · logo');
		expect(rowLabel({})).toBe('Ohne Namen');
	});
});

describe('filterRows', () => {
	const rows = toDataRows([
		{ name: 'Max', committee: 'GV' },
		{ name: 'Erika', committee: 'SR' },
		{ name: 'Olaf', committee: 'SR' }
	]);
	rows[2].selected = false;
	const run = (options: Partial<Parameters<typeof filterRows>[1]>) =>
		filterRows(rows, {
			filter: 'all',
			query: '',
			committee: '',
			hasIssues: (i) => i === 1,
			...options
		});

	it('combines filter, committee and search', () => {
		expect(run({})).toEqual([0, 1, 2]);
		expect(run({ filter: 'issues' })).toEqual([1]);
		expect(run({ filter: 'selected' })).toEqual([0, 1]);
		expect(run({ filter: 'unselected' })).toEqual([2]);
		expect(run({ committee: 'SR', query: 'ol' })).toEqual([2]);
		expect(run({ filter: 'bogus' as never })).toEqual([0, 1, 2]);
	});
});
