import { PDFDocument, PageSizes, rgb, type PDFPage } from 'pdf-lib';

/** White border around the grid, holding the cut marks (10 mm). */
const SHEET_MARGIN = 28.35;
/** Length of a cut mark and its distance from the grid */
const MARK_LENGTH = 14;
const MARK_GAP = 4;

interface SheetGrid {
	/** Sheet size in points (A4, portrait or landscape) */
	sheet: [number, number];
	columns: number;
	rows: number;
	/** Bottom left corner of the grid */
	originX: number;
	originY: number;
}

function gridFor(sheet: [number, number], width: number, height: number): SheetGrid {
	const columns = Math.max(1, Math.floor((sheet[0] - 2 * SHEET_MARGIN) / width));
	const rows = Math.max(1, Math.floor((sheet[1] - 2 * SHEET_MARGIN) / height));
	return {
		sheet,
		columns,
		rows,
		originX: (sheet[0] - columns * width) / 2,
		originY: (sheet[1] - rows * height) / 2
	};
}

/** The A4 orientation that fits the most items of this size (portrait on a tie). */
export function sheetGrid(width: number, height: number): SheetGrid {
	const [w, h] = PageSizes.A4;
	const portrait = gridFor([w, h], width, height);
	const landscape = gridFor([h, w], width, height);
	return landscape.columns * landscape.rows > portrait.columns * portrait.rows
		? landscape
		: portrait;
}

export const itemsPerSheet = (width: number, height: number) => {
	const grid = sheetGrid(width, height);
	return grid.columns * grid.rows;
};

/** Short lines outside the grid at every column and row boundary. */
function drawCutMarks(page: PDFPage, grid: SheetGrid, width: number, height: number) {
	const color = rgb(0.3, 0.3, 0.3);
	const top = grid.originY + grid.rows * height;
	const right = grid.originX + grid.columns * width;
	const line = (x1: number, y1: number, x2: number, y2: number) =>
		page.drawLine({ start: { x: x1, y: y1 }, end: { x: x2, y: y2 }, thickness: 0.4, color });
	for (let c = 0; c <= grid.columns; c++) {
		const x = grid.originX + c * width;
		line(x, grid.originY - MARK_GAP, x, grid.originY - MARK_GAP - MARK_LENGTH);
		line(x, top + MARK_GAP, x, top + MARK_GAP + MARK_LENGTH);
	}
	for (let r = 0; r <= grid.rows; r++) {
		const y = grid.originY + r * height;
		line(grid.originX - MARK_GAP, y, grid.originX - MARK_GAP - MARK_LENGTH, y);
		line(right + MARK_GAP, y, right + MARK_GAP + MARK_LENGTH, y);
	}
}

/**
 * Arranges the (equally sized) pages of a PDF on A4 sheets with cut marks,
 * left to right, top to bottom. The pages are embedded within the same
 * document, so images are shared and not compressed again.
 */
export async function imposeOnA4(bytes: Uint8Array): Promise<Uint8Array> {
	const pdfDoc = await PDFDocument.load(bytes);
	const pages = pdfDoc.getPages();
	if (pages.length === 0) return bytes;
	const { width, height } = pages[0].getSize();
	const grid = sheetGrid(width, height);
	const perSheet = grid.columns * grid.rows;
	const embedded = await pdfDoc.embedPages(pages);

	for (let start = 0; start < embedded.length; start += perSheet) {
		const sheet = pdfDoc.addPage(grid.sheet);
		embedded.slice(start, start + perSheet).forEach((page, i) => {
			const column = i % grid.columns;
			const row = grid.rows - 1 - Math.floor(i / grid.columns);
			sheet.drawPage(page, {
				x: grid.originX + column * width,
				y: grid.originY + row * height,
				width,
				height
			});
		});
		drawCutMarks(sheet, grid, width, height);
	}
	for (let i = pages.length - 1; i >= 0; i--) pdfDoc.removePage(i);
	return pdfDoc.save();
}
