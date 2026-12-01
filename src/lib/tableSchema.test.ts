import { describe, expect, it } from 'vitest';
import { tableSchema } from './tableSchema';

const parseRow = (row: Record<string, unknown>) => tableSchema.safeParse([row]);
const messages = (row: Record<string, unknown>) => {
	const result = parseRow(row);
	return result.success ? [] : result.error.issues.map((issue) => issue.message);
};

describe('tableSchema', () => {
	it.each(['de', 'DE', 'Fr', 'un', 'UN'])('accepts the country code %s', (code) => {
		expect(parseRow({ name: 'A', countryAlpha2Code: code }).success).toBe(true);
	});

	it('rejects unknown country codes', () => {
		expect(messages({ name: 'A', countryAlpha2Code: 'xx' })[0]).toContain('ISO 3166-1 alpha-2');
	});

	it('accepts an empty country code with an alternative image', () => {
		expect(
			parseRow({ name: 'A', countryAlpha2Code: '', alternativeImage: 'img', countryName: 'X' })
				.success
		).toBe(true);
	});

	it('converts numeric ids to strings', () => {
		const result = tableSchema.parse([{ name: 'A', countryAlpha2Code: 'de', id: 42 }]);
		expect(result[0].id).toBe('42');
	});

	it('requires a name or a committee', () => {
		expect(messages({ countryAlpha2Code: 'de' })[0]).toContain('committee');
		expect(parseRow({ committee: 'GV', countryAlpha2Code: 'de' }).success).toBe(true);
	});

	it('requires either a country code or an alternative image, not both', () => {
		expect(messages({ name: 'A' })[0]).toContain('alternativeImage');
		expect(messages({ name: 'A', countryAlpha2Code: 'de', alternativeImage: 'img' })[0]).toContain(
			'nicht gleichzeitig'
		);
	});

	it('requires a country name for an alternative image', () => {
		expect(messages({ name: 'A', alternativeImage: 'img' })[0]).toContain('countryName');
	});

	it('rejects unknown media consent values', () => {
		expect(
			parseRow({ name: 'A', countryAlpha2Code: 'de', mediaConsentStatus: 'MAYBE' }).success
		).toBe(false);
	});
});
