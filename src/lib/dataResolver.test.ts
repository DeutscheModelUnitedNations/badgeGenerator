import { describe, expect, it } from 'vitest';
import { resolveTableData } from './dataResolver';

describe('resolveTableData', () => {
	it('fills the country name from the code in the requested language', () => {
		const [de, en] = [
			resolveTableData([{ name: 'A', countryAlpha2Code: 'de' }])[0],
			resolveTableData([{ name: 'A', countryAlpha2Code: 'de' }], 'eng')[0]
		];
		expect(de.countryName).toBe('Deutschland');
		expect(en.countryName).toBe('Germany');
	});

	it('translates the UN', () => {
		expect(resolveTableData([{ name: 'A', countryAlpha2Code: 'un' }], 'fra')[0].countryName).toBe(
			'Nations Unies'
		);
	});

	it('falls back to the English name, then to the code itself', () => {
		// A language world-countries has no translations for
		const [de] = resolveTableData([{ name: 'A', countryAlpha2Code: 'de' }], 'xyz' as never);
		expect(de.countryName).toBe('Germany');
		const [unknown] = resolveTableData([{ name: 'A', countryAlpha2Code: 'xx' }]);
		expect(unknown.countryName).toBe('XX');
	});

	it('keeps a given country name', () => {
		const [row] = resolveTableData([{ name: 'A', countryAlpha2Code: 'de', countryName: 'BRD' }]);
		expect(row.countryName).toBe('BRD');
	});

	it('uses the committee as name and clears it', () => {
		const [row] = resolveTableData([{ committee: 'GV', countryAlpha2Code: 'de' }]);
		expect(row).toMatchObject({ name: 'GV', committee: undefined });
	});

	it('defaults media consent to ALLOWED_ALL and missing texts to empty strings', () => {
		const [row] = resolveTableData([{ alternativeImage: 'img' }]);
		expect(row).toMatchObject({ mediaConsentStatus: 'ALLOWED_ALL', name: '', countryName: '' });
	});
});
