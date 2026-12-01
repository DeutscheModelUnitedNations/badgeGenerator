import { rgb, type PDFDocument } from 'pdf-lib';
import type { ResolvedTableRow, ResolvedTableSchema } from './dataResolver';
import type { GenerationReporter } from './generationEvents';
import { drawBarcode, drawImageContained, getBrandInfo, type Box } from './pdfCommon';
import { TextPageGenerator, generateRowPages } from './pdfPageGenerator';
import type { Brand } from './types';

/** Where a badge layout puts its elements (PDF points, origin bottom left). */
export interface BadgeLayout {
	flag: Box;
	logo: Box;
	barcode: Box;
	titleY: number;
	nameY: number;
	pronounsY: number;
}

const MEDIA_CONSENT_CIRCLE_RADIUS = 3;
const MEDIA_CONSENT_MARGIN_BORDER = 10;

/**
 * A name badge: flag with border, brand logo, optional barcode of the id,
 * country name, name (with committee) and pronouns. Subclasses define the
 * page format, the layout and their own branding.
 */
export abstract class BadgeGenerator extends TextPageGenerator {
	constructor(
		pdfDoc: PDFDocument,
		rowData: ResolvedTableRow,
		rowNumber: number,
		reporter: GenerationReporter,
		readonly brand: Brand,
		readonly showTrimBorder: boolean
	) {
		super(pdfDoc, rowData, rowNumber, reporter);
	}

	protected abstract layout(width: number, height: number): BadgeLayout;

	/** Draws the brand-specific extras (e.g. a DMUN logo or the conference name). */
	protected abstract drawBranding(): Promise<void>;

	async generateContent(): Promise<void> {
		const { width, height } = this.page.getSize();
		const layout = this.layout(width, height);

		this.drawMediaConsentDot(
			{
				x: width - MEDIA_CONSENT_MARGIN_BORDER - MEDIA_CONSENT_CIRCLE_RADIUS,
				y: height - MEDIA_CONSENT_MARGIN_BORDER - MEDIA_CONSENT_CIRCLE_RADIUS
			},
			MEDIA_CONSENT_CIRCLE_RADIUS
		);

		await this.drawRowImage((image) => this.page.drawImage(image, layout.flag));
		this.page.drawRectangle({ ...layout.flag, borderColor: rgb(0, 0, 0), borderWidth: 0.5 });

		await this.drawOptionalImage(getBrandInfo(this.brand).brandLogo, (logo) =>
			drawImageContained(this.page, logo, layout.logo)
		);
		this.drawIdBarcode(layout.barcode);
		await this.drawBranding();
		this.drawTexts(layout);

		if (this.showTrimBorder) this.drawTrimBorder();
	}

	private drawIdBarcode(box: Box): void {
		if (!this.rowData.id) return;
		try {
			drawBarcode(this.page, this.rowData.id, box);
		} catch (error) {
			console.error('Error generating barcode:', error);
		}
	}

	private drawTexts(layout: BadgeLayout): void {
		const { title, heading } = this.fontSize;
		this.drawCenteredText(
			this.boldFont,
			this.rowData.countryName,
			{ y: layout.titleY, size: title },
			'countryName'
		);
		this.drawCenteredText(
			this.regularFont,
			this.nameText,
			{ y: layout.nameY, size: heading },
			'name'
		);

		const { pronouns } = this.rowData;
		if (pronouns) {
			this.page.drawText(pronouns, {
				x:
					this.page.getSize().width / 2 - this.regularFont.widthOfTextAtSize(pronouns, heading) / 2,
				y: layout.pronounsY,
				size: heading
			});
		}
	}
}

type BadgeGeneratorClass = new (
	...args: ConstructorParameters<typeof BadgeGenerator>
) => BadgeGenerator;

/** Generates a PDF with one badge page per row. */
export function generateBadgePDF(
	Generator: BadgeGeneratorClass,
	pdfDoc: PDFDocument,
	fileData: ResolvedTableSchema,
	brand: Brand,
	reporter: GenerationReporter,
	showTrimBorder: boolean
): Promise<Uint8Array> {
	return generateRowPages(
		pdfDoc,
		fileData,
		reporter,
		(row, i) => new Generator(pdfDoc, row, i, reporter, brand, showTrimBorder)
	);
}
