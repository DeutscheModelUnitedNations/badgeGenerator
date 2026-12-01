import { describe, expect, it } from 'vitest';
import { countryDisplayName, countryOptions, filterCountries, flagUrl } from './countries';

describe('countryOptions', () => {
	it('starts with the UN, then countries sorted by German name', () => {
		expect(countryOptions[0]).toEqual({ name: 'Vereinte Nationen (UN)', code: 'UN' });
		const names = countryOptions.slice(1).map((c) => c.name);
		expect(names).toEqual([...names].sort((a, b) => a.localeCompare(b, 'de')));
		expect(countryOptions).toContainEqual({ name: 'Deutschland', code: 'DE' });
	});
});

describe('filterCountries', () => {
	it('returns all options for a blank query', () => {
		expect(filterCountries('  ')).toBe(countryOptions);
	});

	it('matches names and codes case-insensitively', () => {
		expect(filterCountries('deutsch').map((c) => c.code)).toContain('DE');
		expect(filterCountries('fr').map((c) => c.code)).toContain('FR');
		expect(filterCountries('zzzz')).toEqual([]);
	});
});

describe('countryDisplayName', () => {
	it('names the UN and known countries in German', () => {
		expect(countryDisplayName('UN')).toBe('Vereinte Nationen');
		expect(countryDisplayName('DE')).toBe('Deutschland');
	});

	it('is undefined for unknown codes', () => {
		expect(countryDisplayName('XX')).toBeUndefined();
	});
});

it('flagUrl uses the lower-case code', () => {
	expect(flagUrl('UN')).toBe('/flags/un.png');
	expect(flagUrl('DE')).toBe('/flags/de.png');
});
