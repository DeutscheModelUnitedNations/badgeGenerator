import { describe, expect, it } from 'vitest';
import {
	itemsPerSheetFor,
	printHints,
	productFilename,
	productInfo,
	sortProducts
} from './products';

describe('products', () => {
	it('names files after product, brand and date', () => {
		const date = new Date('2026-12-01T10:00:00Z');
		expect(productFilename('PLACARD', 'MUNBW', date)).toBe('Laenderschilder_MUNBW_2026-12-01.pdf');
		expect(productFilename('FLAG', 'MUNBW', date)).toBe('Flaggen_2026-12-01.pdf');
	});

	it('sorts products in their canonical order', () => {
		expect(sortProducts(['FLAG', 'PLACARD'])).toEqual(['PLACARD', 'FLAG']);
		expect(productInfo('nope' as never).type).toBe('PLACARD');
	});

	it('knows how many fit on an A4 sheet', () => {
		expect(itemsPerSheetFor('VERTICAL_BADGE')).toBe(10);
		expect(itemsPerSheetFor('HORIZONTAL_BADGE')).toBe(10);
	});

	it('gives print hints for the chosen layout', () => {
		expect(printHints('VERTICAL_BADGE', { layout: 'a4' })).toContain('10 pro A4-Seite.');
		expect(printHints('VERTICAL_BADGE', { layout: 'single' }).join(' ')).toContain(
			'Eine Seite pro Schild'
		);
		expect(printHints('PLACARD', { layout: 'a4' }).join(' ')).not.toContain('Duplex');
		expect(printHints('PLACARD', { layout: 'single', hasBackPage: true }).join(' ')).toContain(
			'Duplex'
		);
	});
});
