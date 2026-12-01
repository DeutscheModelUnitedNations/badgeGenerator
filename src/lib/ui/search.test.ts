import { describe, expect, it } from 'vitest';
import { filterByTitle, matchesQuery } from './search';

describe('matchesQuery', () => {
	it('matches case-insensitive substrings', () => {
		expect(matchesQuery('Logo DMUN', 'dmun')).toBe(true);
		expect(matchesQuery('Logo', 'x')).toBe(false);
	});
});

describe('filterByTitle', () => {
	const items = [{ title: 'Alpha' }, { title: 'Beta' }];

	it('returns all items for a blank query', () => {
		expect(filterByTitle(items, ' ')).toBe(items);
	});

	it('filters by title', () => {
		expect(filterByTitle(items, 'ALP')).toEqual([{ title: 'Alpha' }]);
	});
});
