import { PDFDocument, rgb, type PDFPage } from 'pdf-lib';
import type { ResolvedTableRow, ResolvedTableSchema } from './dataResolver';
import { embedImageOnce, getRowImageUrl } from './pdfCommon';
import { WarningType, type GenerationReporter } from './generationEvents';

class PDFFlagGenerator {
	pdfDoc: PDFDocument;
	page!: PDFPage;
	rowData: ResolvedTableRow;
	rowNumber: number;
	showTrimBorder: boolean;
	reporter: GenerationReporter;

	constructor(
		pdfDoc: PDFDocument,
		rowData: ResolvedTableRow,
		rowNumber: number,
		reporter: GenerationReporter,
		showTrimBorder: boolean = false
	) {
		this.pdfDoc = pdfDoc;
		this.reporter = reporter;
		this.rowData = rowData;
		this.rowNumber = rowNumber;
		this.showTrimBorder = showTrimBorder;
	}

	protected async initialize(): Promise<void> {
		// Landscape 4:3 aspect ratio to match flag-icons library (1000x750)
		this.page = this.pdfDoc.addPage([155.91 * (4 / 3), 155.91]);
	}

	async generateContent(): Promise<void> {
		const { width, height } = this.page.getSize();

		try {
			const embeddedImage = await embedImageOnce(this.pdfDoc, getRowImageUrl(this.rowData));

			// Fill the entire page edge-to-edge
			this.page.drawImage(embeddedImage, {
				x: 0,
				y: 0,
				width: width,
				height: height
			});
		} catch (error) {
			console.error('Error loading flag:', error);
			this.reporter.warning({
				type: WarningType.IMAGE,
				message: 'Flagge / Bild konnte nicht geladen werden.',
				path: [
					`${this.rowNumber}`,
					this.rowData.alternativeImage ? 'alternativeImage' : 'countryAlpha2Code'
				]
			});
		}

		if (this.showTrimBorder) {
			this.page.drawRectangle({
				x: 0,
				y: 0,
				width: width,
				height: height,
				borderColor: rgb(0.6, 0.6, 0.6),
				borderWidth: 0.25
			});
		}
	}

	public async generate(): Promise<PDFPage> {
		await this.initialize();
		await this.generateContent();
		return this.page;
	}
}

export async function generateFlagPDF(
	fileData: ResolvedTableSchema,
	reporter: GenerationReporter,
	showTrimBorder: boolean = false
): Promise<Uint8Array> {
	const pdfDoc = await PDFDocument.create();

	const pageGenerators = fileData.map(
		(row, i) => new PDFFlagGenerator(pdfDoc, row, i, reporter, showTrimBorder)
	);

	for (let i = 0; i < pageGenerators.length; i++) {
		await pageGenerators[i].generate();
		reporter.progress(i + 1, fileData.length);
	}

	reporter.saving();
	return pdfDoc.save();
}
