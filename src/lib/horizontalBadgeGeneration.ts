import { PDFDocument } from 'pdf-lib';
import type { ResolvedTableSchema } from './dataResolver';
import type { Brand } from './types';
import { getBrandInfo } from './pdfCommon';
import type { GenerationReporter } from './generationEvents';
import { BadgeGenerator, generateBadgePDF, type BadgeLayout } from './badgeGenerator';

const IMG_MARGIN_BOTTOM = 16;
const IMG_MARGIN_LEFT = 20;
const IMG_WIDTH = 100;
const IMG_HEIGHT = 75;
const LOGO_SCALE = 0.8;
const LOGO_IMG_WIDTH = IMG_HEIGHT * LOGO_SCALE;
const LOGO_IMG_HEIGHT = IMG_HEIGHT * LOGO_SCALE;
const LOGO_OFFSET_Y = 8;
const BARCODE_HEIGHT = 10;
const BARCODE_GAP = 2;

/** 241 x 155.91mm pin badge: texts on top, flag bottom left, logo bottom right. */
class PDFHorizontalBadgeGenerator extends BadgeGenerator {
	protected readonly pageSize: [number, number] = [241.0, 155.91];
	protected readonly fontSize = { title: 16, heading: 11, normal: 7 };

	/** Horizontal center of the space right of the flag. */
	private get middleOfEmptySpace(): number {
		const { width } = this.page.getSize();
		return IMG_MARGIN_LEFT + IMG_WIDTH + (width - IMG_MARGIN_LEFT - IMG_WIDTH) / 2;
	}

	protected layout(_width: number, height: number): BadgeLayout {
		return {
			flag: { x: IMG_MARGIN_LEFT, y: IMG_MARGIN_BOTTOM, width: IMG_WIDTH, height: IMG_HEIGHT },
			logo: {
				x: this.middleOfEmptySpace - LOGO_IMG_WIDTH / 2,
				y: IMG_MARGIN_BOTTOM + (IMG_HEIGHT - LOGO_IMG_HEIGHT) / 2 + LOGO_OFFSET_Y,
				width: LOGO_IMG_WIDTH,
				height: LOGO_IMG_HEIGHT
			},
			// Under the flag, same width
			barcode: {
				x: IMG_MARGIN_LEFT,
				y: IMG_MARGIN_BOTTOM - BARCODE_GAP - BARCODE_HEIGHT,
				width: IMG_WIDTH,
				height: BARCODE_HEIGHT
			},
			titleY: height - 25,
			nameY: height - 40,
			pronounsY: height - 52
		};
	}

	/** "Model United Nations" and the conference name under the logo. */
	protected async drawBranding(): Promise<void> {
		const size = this.fontSize.normal;
		const center = this.middleOfEmptySpace;
		const drawLine = (text: string, y: number) =>
			this.page.drawText(text, {
				x: center - this.regularFont.widthOfTextAtSize(text, size) / 2,
				y,
				size
			});
		this.page.setFont(this.regularFont);
		drawLine('Model United Nations', IMG_MARGIN_BOTTOM + 7);
		drawLine(getBrandInfo(this.brand).conferenceName, IMG_MARGIN_BOTTOM);
	}
}

export async function generateHorizontalBadgePDF(
	fileData: ResolvedTableSchema,
	brand: Brand,
	reporter: GenerationReporter,
	showTrimBorder: boolean = false
): Promise<Uint8Array> {
	const pdfDoc = await PDFDocument.create();
	return generateBadgePDF(
		PDFHorizontalBadgeGenerator,
		pdfDoc,
		fileData,
		brand,
		reporter,
		showTrimBorder
	);
}
