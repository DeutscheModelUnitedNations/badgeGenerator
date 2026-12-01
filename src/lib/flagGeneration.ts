import { PDFDocument, type PDFDocument as PDFDocumentType } from 'pdf-lib';
import type { ResolvedTableRow, ResolvedTableSchema } from './dataResolver';
import type { GenerationReporter } from './generationEvents';
import { RowPageGenerator, generateRowPages } from './pdfPageGenerator';

/** The row's flag (or alternative image), filling the whole page. */
class PDFFlagGenerator extends RowPageGenerator {
	constructor(
		pdfDoc: PDFDocumentType,
		rowData: ResolvedTableRow,
		rowNumber: number,
		reporter: GenerationReporter,
		readonly showTrimBorder: boolean
	) {
		super(pdfDoc, rowData, rowNumber, reporter);
	}

	protected async initialize(): Promise<void> {
		// Landscape 4:3 aspect ratio to match flag-icons library (1000x750)
		this.page = this.pdfDoc.addPage([155.91 * (4 / 3), 155.91]);
	}

	async generateContent(): Promise<void> {
		const { width, height } = this.page.getSize();
		// Fill the entire page edge-to-edge
		await this.drawRowImage((image) => this.page.drawImage(image, { x: 0, y: 0, width, height }));
		if (this.showTrimBorder) this.drawTrimBorder();
	}
}

export async function generateFlagPDF(
	fileData: ResolvedTableSchema,
	reporter: GenerationReporter,
	showTrimBorder: boolean = false
): Promise<Uint8Array> {
	const pdfDoc = await PDFDocument.create();
	return generateRowPages(
		pdfDoc,
		fileData,
		reporter,
		(row, i) => new PDFFlagGenerator(pdfDoc, row, i, reporter, showTrimBorder)
	);
}
