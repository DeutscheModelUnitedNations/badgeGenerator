import { PDFDocument, rgb, PageSizes, degrees, type PDFEmbeddedPage, type PDFImage } from 'pdf-lib';
import type { ResolvedTableRow, ResolvedTableSchema } from './dataResolver';
import type { Brand, PlacardTemplateOptions } from './types';
import { drawImageContained, type Box } from './pdfCommon';
import type { GenerationReporter } from './generationEvents';
import { CDN_ASSETS, cdnProxyUrl } from './cdnAssets';
import { TextPageGenerator, generateRowPages } from './pdfPageGenerator';

const PAGE_MARGIN = 40;
const MEDIA_CONSENT_CIRCLE_RADIUS = 5;
const MEDIA_CONSENT_MARGIN_TO_MIDDLE = 20;

const LOGO_DISTANCE_FROM_VERTICAL_MIDDLE = 160;
const LOGO_DISTANCE_FROM_HORIZONTAL_MIDDLE = 250;
const LOGO_IMG_WIDTH = 130;
const LOGO_IMG_HEIGHT = 130;
// The CDN watermarks are gray (#9C9C9C); 0.25 gives the same faint tone as black at 0.1
const LOGO_IMG_OPACITY = 0.25;

const FLAG_MARGIN_FROM_MIDDLE = 20;
const FLAG_WIDTH = 200;
const FLAG_HEIGHT = 150;

const NAME_DISTANCE_FROM_MIDDLE = 270;
const TITLE_DISTANCE_FROM_MIDDLE = 225;

/**
 * A4 landscape placard, folded along the horizontal middle. The top half is
 * drawn upside down so it reads correctly from the back. With a front
 * overlay (template), the bottom half shows the template instead.
 */
class PDFPlacardGenerator extends TextPageGenerator {
	protected readonly pageSize: [number, number] = [PageSizes.A4[1], PageSizes.A4[0]];
	protected readonly fontSize = { title: 36, heading: 24, normal: 11 };

	constructor(
		pdfDoc: PDFDocument,
		rowData: ResolvedTableRow,
		rowNumber: number,
		reporter: GenerationReporter,
		readonly brand: Brand,
		readonly frontOverlayPage?: PDFEmbeddedPage
	) {
		super(pdfDoc, rowData, rowNumber, reporter);
	}

	/** The bottom half is only drawn if no front overlay replaces it. */
	private get drawsBottomHalf(): boolean {
		return !this.frontOverlayPage;
	}

	async generateContent(): Promise<void> {
		this.drawFrontOverlay();
		this.drawMediaConsentDots();
		await this.drawWatermarks();
		await this.drawFlags();
		this.drawTexts();
		this.drawFoldLine();
	}

	/** Front overlay scaled to the page width, aligned to the bottom of the page. */
	private drawFrontOverlay(): void {
		if (!this.frontOverlayPage) return;
		const { width } = this.page.getSize();
		const overlayDims = this.frontOverlayPage.scale(1);
		const scale = width / overlayDims.width;
		const scaledWidth = overlayDims.width * scale;
		const scaledHeight = overlayDims.height * scale;
		this.page.drawPage(this.frontOverlayPage, {
			x: (width - scaledWidth) / 2,
			y: 0,
			width: scaledWidth,
			height: scaledHeight
		});
	}

	private drawMediaConsentDots(): void {
		const { width, height } = this.page.getSize();
		const r = MEDIA_CONSENT_CIRCLE_RADIUS;
		if (this.drawsBottomHalf) {
			this.drawMediaConsentDot(
				{ x: width - PAGE_MARGIN - r, y: height / 2 - MEDIA_CONSENT_MARGIN_TO_MIDDLE - r },
				r
			);
		}
		this.drawMediaConsentDot(
			{ x: PAGE_MARGIN + r, y: height / 2 + MEDIA_CONSENT_MARGIN_TO_MIDDLE + r },
			r
		);
	}

	/** Faint brand logos left and right of the flag, on both halves. */
	private async drawWatermarks(): Promise<void> {
		if (this.brand === 'UN') return;
		await this.drawOptionalImage(cdnProxyUrl(CDN_ASSETS.watermark[this.brand]), (logo) =>
			this.drawWatermarkLogos(logo)
		);
	}

	private drawWatermarkLogos(logo: PDFImage): void {
		const { width, height } = this.page.getSize();
		const box = (centerX: number, bottomY: number): Box => ({
			x: centerX - LOGO_IMG_WIDTH / 2,
			y: bottomY,
			width: LOGO_IMG_WIDTH,
			height: LOGO_IMG_HEIGHT
		});
		const topY = height / 2 + LOGO_DISTANCE_FROM_VERTICAL_MIDDLE - LOGO_IMG_HEIGHT;
		const bottomY = height / 2 - LOGO_DISTANCE_FROM_VERTICAL_MIDDLE;
		const xs = [
			width / 2 - LOGO_DISTANCE_FROM_HORIZONTAL_MIDDLE,
			width / 2 + LOGO_DISTANCE_FROM_HORIZONTAL_MIDDLE
		];
		for (const x of xs) {
			drawImageContained(this.page, logo, box(x, topY), {
				opacity: LOGO_IMG_OPACITY,
				rotate180: true
			});
		}
		if (!this.drawsBottomHalf) return;
		for (const x of xs) {
			drawImageContained(this.page, logo, box(x, bottomY), { opacity: LOGO_IMG_OPACITY });
		}
	}

	/** The row's flag with a border, upside down on top and upright on the bottom. */
	private async drawFlags(): Promise<void> {
		const { width, height } = this.page.getSize();
		const size = { width: FLAG_WIDTH, height: FLAG_HEIGHT };
		const top = {
			x: width / 2 + FLAG_WIDTH / 2,
			y: height / 2 + FLAG_HEIGHT + FLAG_MARGIN_FROM_MIDDLE,
			rotate: degrees(180),
			...size
		};
		const bottom = {
			x: width / 2 - FLAG_WIDTH / 2,
			y: height / 2 - FLAG_HEIGHT - FLAG_MARGIN_FROM_MIDDLE,
			...size
		};
		const positions = this.drawsBottomHalf ? [top, bottom] : [top];

		await this.drawRowImage((flag) => {
			for (const position of positions) this.page.drawImage(flag, position);
		}, 'Flagge / Bild konnte nicht geladen werden. Ist das Bild verfügbar?');

		for (const position of positions) {
			this.page.drawRectangle({ ...position, borderColor: rgb(0, 0, 0), borderWidth: 1 });
		}
	}

	/** Name and country name, upright on the bottom half and upside down on top. */
	private drawTexts(): void {
		const middle = this.page.getSize().height / 2;
		const texts = [
			{
				font: this.regularFont,
				text: this.nameText,
				distance: NAME_DISTANCE_FROM_MIDDLE,
				size: this.fontSize.heading,
				column: 'name'
			},
			{
				font: this.boldFont,
				text: this.rowData.countryName,
				distance: TITLE_DISTANCE_FROM_MIDDLE,
				size: this.fontSize.title,
				column: 'countryName'
			}
		];
		for (const { font, text, distance, size, column } of texts) {
			if (this.drawsBottomHalf) {
				this.drawCenteredText(font, text, { y: middle - distance, size }, column);
			}
			this.drawCenteredText(font, text, { y: middle + distance, size, rotated: true }, column);
		}
	}

	private drawFoldLine(): void {
		const { width, height } = this.page.getSize();
		this.page.drawLine({
			start: { x: 0, y: height / 2 },
			end: { x: width, y: height / 2 },
			thickness: 1,
			color: rgb(0.95, 0.95, 0.95)
		});
	}
}

/**
 * Embeds the template pages: the first page as front overlay (modes `front`
 * and `both`) and the back page (first page for `back`, second for `both`).
 */
async function loadPlacardTemplate(pdfDoc: PDFDocument, options?: PlacardTemplateOptions) {
	if (!options) return {};
	const templateDoc = await PDFDocument.load(options.templateBytes);
	const usesFront = options.mode !== 'back';
	const backPageIndex = { front: undefined, back: 0, both: 1 }[options.mode];

	const [frontOverlayPage] = usesFront ? await pdfDoc.embedPdf(templateDoc, [0]) : [];
	const hasBackPage = backPageIndex !== undefined && backPageIndex < templateDoc.getPageCount();
	const [backPage] = hasBackPage ? await pdfDoc.embedPdf(templateDoc, [backPageIndex]) : [];
	return { frontOverlayPage, backPage };
}

export async function generatePlacardPDF(
	fileData: ResolvedTableSchema,
	brand: Brand,
	reporter: GenerationReporter,
	templateOptions?: PlacardTemplateOptions
): Promise<Uint8Array> {
	const pdfDoc = await PDFDocument.create();
	const { frontOverlayPage, backPage } = await loadPlacardTemplate(pdfDoc, templateOptions);

	return generateRowPages(
		pdfDoc,
		fileData,
		reporter,
		(row, i) => new PDFPlacardGenerator(pdfDoc, row, i, reporter, brand, frontOverlayPage),
		// The back page is embedded once and drawn after every placard, so its
		// resources are stored a single time instead of copied per row.
		() => {
			if (backPage) pdfDoc.addPage([backPage.width, backPage.height]).drawPage(backPage);
		}
	);
}
