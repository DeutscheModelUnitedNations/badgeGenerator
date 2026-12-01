import { describe, expect, it } from 'vitest';
import { PDFDocument } from 'pdf-lib';
import { imposeOnA4, itemsPerSheet, sheetGrid } from './imposition';

async function pdfWithPages(count: number, size: [number, number]) {
	const doc = await PDFDocument.create();
	for (let i = 0; i < count; i++) doc.addPage(size).drawText(`${i}`);
	return doc.save();
}

describe('sheetGrid', () => {
	it.each([
		[[155.91, 241], 5, 2, 'landscape'],
		[[241, 155.91], 2, 5, 'portrait'],
		[[207.88, 155.91], 2, 5, 'portrait']
	] as const)('fits %j as %i × %i (%s)', ([w, h], columns, rows, orientation) => {
		const grid = sheetGrid(w, h);
		expect([grid.columns, grid.rows]).toEqual([columns, rows]);
		expect(grid.sheet[0] > grid.sheet[1] ? 'landscape' : 'portrait').toBe(orientation);
		expect(itemsPerSheet(w, h)).toBe(columns * rows);
	});

	it('centers the grid on the sheet', () => {
		const grid = sheetGrid(241, 155.91);
		expect(grid.originX * 2 + grid.columns * 241).toBeCloseTo(grid.sheet[0]);
		expect(grid.originY * 2 + grid.rows * 155.91).toBeCloseTo(grid.sheet[1]);
	});

	it('places at least one oversized item', () => {
		expect(itemsPerSheet(2000, 2000)).toBe(1);
	});
});

describe('imposeOnA4', () => {
	it('puts ten badges on each A4 sheet', async () => {
		const result = await PDFDocument.load(await imposeOnA4(await pdfWithPages(23, [241, 155.91])));
		expect(result.getPageCount()).toBe(3);
		expect(result.getPage(0).getSize()).toEqual({ width: 595.28, height: 841.89 });
	});

	it('returns an empty document unchanged', async () => {
		const empty = await (await PDFDocument.create()).save({ addDefaultPage: false });
		expect(await imposeOnA4(empty)).toBe(empty);
	});
});
