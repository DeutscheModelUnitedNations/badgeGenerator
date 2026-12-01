import { describe, expect, it } from 'vitest';
import { buildTemplateCsv, templateColumns } from './csvTemplate';

describe('buildTemplateCsv', () => {
	it('writes the selected columns in template order and one empty row', () => {
		expect(buildTemplateCsv(new Set(['countryAlpha2Code', 'name']))).toBe(
			'name,countryAlpha2Code\n,\n'
		);
	});

	it('defaults to name, committee and country code', () => {
		const defaults = new Set(templateColumns.filter((c) => c.default).map((c) => c.key));
		expect(buildTemplateCsv(defaults)).toBe('name,committee,countryAlpha2Code\n,,\n');
	});
});
