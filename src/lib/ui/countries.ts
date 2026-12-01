import WorldCountries from '@deutschemodelunitednations/world-countries';
import { matchesQuery } from './search';

interface CountryOption {
	name: string;
	code: string;
}

const UN_DISPLAY_NAME = 'Vereinte Nationen';

/** All selectable countries (German names, sorted), with the UN first. */
export const countryOptions: CountryOption[] = [
	{ name: `${UN_DISPLAY_NAME} (UN)`, code: 'UN' },
	...WorldCountries.map((c) => ({
		name: c.translations.deu?.common ?? c.name.common,
		code: c.cca2
	})).sort((a, b) => a.name.localeCompare(b.name, 'de'))
];

/** Case-insensitive search by name or code; an empty query returns all. */
export function filterCountries(query: string, options = countryOptions): CountryOption[] {
	if (!query.trim()) return options;
	return options.filter((c) => matchesQuery(c.name, query) || matchesQuery(c.code, query));
}

/** German display name of an alpha-2 code (or the UN); undefined if unknown. */
export function countryDisplayName(code: string): string | undefined {
	if (code === 'UN') return UN_DISPLAY_NAME;
	const country = WorldCountries.find((c) => c.cca2 === code);
	return country && (country.translations.deu?.common ?? country.name.common);
}

export function flagUrl(code: string): string {
	return `/flags/${code.toLowerCase()}.png`;
}
