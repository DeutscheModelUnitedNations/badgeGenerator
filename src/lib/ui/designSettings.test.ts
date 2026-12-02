import { describe, expect, it } from 'vitest';
import {
	DEFAULT_DESIGN,
	generationParams,
	loadDesign,
	rowsWithAutoCountryName,
	saveDesign
} from './designSettings';
import { emptyTemplateState } from './placardTemplate';

class MemoryStorage {
	items = new Map<string, string>();
	getItem = (key: string) => this.items.get(key) ?? null;
	setItem = (key: string, value: string) => void this.items.set(key, value);
}

describe('design settings', () => {
	it('round-trips through storage', () => {
		const storage = new MemoryStorage() as unknown as Storage;
		const design = {
			types: ['FLAG', 'PLACARD'],
			brand: 'UN',
			showTrimBorder: true,
			countryNameLanguage: 'eng',
			sheetLayout: 'a4'
		} as const;
		saveDesign(storage, { ...design, types: [...design.types] });
		expect(loadDesign(storage)).toEqual(design);
	});

	it('falls back to defaults for missing or invalid values', () => {
		const storage = new MemoryStorage() as unknown as Storage;
		expect(loadDesign(undefined)).toEqual(DEFAULT_DESIGN);
		storage.setItem(
			'badge-generator-design',
			'{"types":["POSTER"],"brand":"X","sheetLayout":"b5"}'
		);
		expect(loadDesign(storage)).toEqual(DEFAULT_DESIGN);
		storage.setItem('badge-generator-design', 'broken');
		expect(loadDesign(storage)).toEqual(DEFAULT_DESIGN);
		expect(() =>
			saveDesign(
				{
					setItem: () => {
						throw new Error('full');
					}
				} as unknown as Storage,
				DEFAULT_DESIGN
			)
		).not.toThrow();
	});

	it('builds generator parameters per product', () => {
		const template = {
			state: { ...emptyTemplateState(), bytes: new Uint8Array([1]), pageCount: 1 },
			mode: 'front' as const
		};
		const rows = [{ name: 'A', countryAlpha2Code: 'DE' }];
		const design = { ...DEFAULT_DESIGN, sheetLayout: 'a4' as const };
		expect(generationParams('PLACARD', rows, design, template)).toMatchObject({
			type: 'PLACARD',
			fileData: rows,
			sheetLayout: 'a4',
			placardTemplate: { mode: 'front' }
		});
		expect(generationParams('FLAG', rows, design, template, 'single')).toMatchObject({
			placardTemplate: undefined,
			sheetLayout: 'single'
		});
	});

	it('counts rows whose country name is filled in automatically', () => {
		expect(
			rowsWithAutoCountryName([
				{ countryAlpha2Code: 'DE' },
				{ countryAlpha2Code: 'FR', countryName: 'Frankreich' },
				{ alternativeImage: 'x' }
			])
		).toBe(1);
	});
});
