import { degrees, rgb, type PDFDocument, type PDFFont, type PDFImage, type PDFPage } from 'pdf-lib';
import type { ResolvedTableRow, ResolvedTableSchema } from './dataResolver';
import { WarningType, type GenerationReporter } from './generationEvents';
import { drawText, embedImageOnce, getRowImageUrl, loadCustomFonts } from './pdfCommon';

interface FontSizes {
	title: number;
	heading: number;
	normal: number;
}

/**
 * Base of the per-row page generators: one instance draws the page(s) of one
 * table row. Lifecycle: `constructor()` → `initialize()` (fonts, page) →
 * `generateContent()` (drawing) → `generate()` runs both and returns the page.
 */
export abstract class RowPageGenerator {
	page!: PDFPage;

	constructor(
		readonly pdfDoc: PDFDocument,
		readonly rowData: ResolvedTableRow,
		readonly rowNumber: number,
		readonly reporter: GenerationReporter
	) {}

	protected abstract initialize(): Promise<void>;
	protected abstract generateContent(): Promise<void>;

	public async generate(): Promise<PDFPage> {
		await this.initialize();
		await this.generateContent();
		return this.page;
	}

	/** Warning path of the row's flag/alternative image column. */
	protected get imagePath(): string[] {
		return [
			`${this.rowNumber}`,
			this.rowData.alternativeImage ? 'alternativeImage' : 'countryAlpha2Code'
		];
	}

	/**
	 * Embeds the row's flag/alternative image and passes it to `draw`. If it
	 * cannot be loaded, an IMAGE warning is reported instead.
	 */
	protected async drawRowImage(
		draw: (image: PDFImage) => void,
		message = 'Flagge / Bild konnte nicht geladen werden.'
	): Promise<void> {
		try {
			draw(await embedImageOnce(this.pdfDoc, getRowImageUrl(this.rowData)));
		} catch (error) {
			console.error('Error loading flag:', error);
			this.reporter.warning({ type: WarningType.IMAGE, message, path: this.imagePath });
		}
	}

	/** Draws an image from `src`; a failed load is only logged. */
	protected async drawOptionalImage(src: string, draw: (image: PDFImage) => void): Promise<void> {
		try {
			draw(await embedImageOnce(this.pdfDoc, src));
		} catch (error) {
			console.error(`Error loading image ${src}:`, error);
		}
	}

	/** Thin gray border at the page edge, marking where to cut. */
	protected drawTrimBorder(): void {
		const { width, height } = this.page.getSize();
		this.page.drawRectangle({
			x: 0,
			y: 0,
			width: width,
			height: height,
			borderColor: rgb(0.6, 0.6, 0.6),
			borderWidth: 0.25
		});
	}

	/**
	 * Colored dot marking restricted media consent (orange: partially allowed,
	 * blue: not allowed). Nothing is drawn if everything is allowed.
	 */
	protected drawMediaConsentDot(center: { x: number; y: number }, radius: number): void {
		const status = this.rowData.mediaConsentStatus;
		if (status === 'ALLOWED_ALL') return;
		this.page.drawCircle({
			color: status === 'PARTIALLY_ALLOWED' ? rgb(1, 0.647, 0) : rgb(0, 0.502, 1),
			size: radius * 2,
			x: center.x,
			y: center.y
		});
	}

	/** Name, followed by the committee in parentheses if there is one. */
	protected get nameText(): string {
		return this.rowData.committee
			? `${this.rowData.name} (${this.rowData.committee})`
			: this.rowData.name;
	}
}

/** Row page generator with the Hausschrift loaded for the row's texts. */
export abstract class TextPageGenerator extends RowPageGenerator {
	regularFont!: PDFFont;
	boldFont!: PDFFont;

	protected abstract readonly pageSize: [number, number];
	protected abstract readonly fontSize: FontSizes;

	protected async initialize(): Promise<void> {
		const fonts = await loadCustomFonts(this.pdfDoc, [
			this.rowData.name,
			this.rowData.committee,
			this.rowData.countryName,
			this.rowData.pronouns
		]);
		this.regularFont = fonts.regular;
		this.boldFont = fonts.bold;
		this.page = this.pdfDoc.addPage(this.pageSize);
	}

	/**
	 * Draws text horizontally centered on the page, warning if it may not fit.
	 * `rotated` draws it upside down (for the back side of a folded placard).
	 */
	protected drawCenteredText(
		font: PDFFont,
		text: string,
		{ y, size, rotated = false }: { y: number; size: number; rotated?: boolean },
		column: string
	): void {
		const halfPage = this.page.getSize().width / 2;
		const halfText = font.widthOfTextAtSize(text, size) / 2;
		drawText(
			this,
			font,
			text,
			rotated
				? { x: halfPage + halfText, y, size, rotate: degrees(180) }
				: { x: halfPage - halfText, y, size },
			[`${this.rowNumber}`, column]
		);
	}
}

/**
 * Creates one page generator per row, runs them in order and saves the
 * document. `afterRow` can add more pages after each row's page.
 */
export async function generateRowPages(
	pdfDoc: PDFDocument,
	fileData: ResolvedTableSchema,
	reporter: GenerationReporter,
	createGenerator: (row: ResolvedTableRow, rowNumber: number) => RowPageGenerator,
	afterRow: () => void = () => {}
): Promise<Uint8Array> {
	for (let i = 0; i < fileData.length; i++) {
		const generator: RowPageGenerator = createGenerator(fileData[i], i);
		await generator.generate();
		afterRow();
		reporter.progress(i + 1, fileData.length);
	}
	reporter.saving();
	return pdfDoc.save();
}
