import { PDFDocument } from 'pdf-lib';
import type { ResolvedTableSchema } from './dataResolver';
import type { Brand } from './types';
import { drawImageContained } from './pdfCommon';
import type { GenerationReporter } from './generationEvents';
import { CDN_ASSETS, cdnProxyUrl } from './cdnAssets';
import { BadgeGenerator, generateBadgePDF, type BadgeLayout } from './badgeGenerator';

const IMG_MARGIN_BOTTOM = 50;
const IMG_MARGIN_SIDE = 30;
const LOGO_IMG_WIDTH = 60;
const LOGO_IMG_HEIGHT = LOGO_IMG_WIDTH;
const LOGO_MARGIN_TOP = 10;
const BARCODE_HEIGHT = 8;
const BARCODE_GAP = 3;
const DMUN_LOGO_WIDTH = 50;
const DMUN_LOGO_HEIGHT = DMUN_LOGO_WIDTH / 2.18;
const DMUN_MARGIN_BOTTOM = 10;

/** 155.91 x 241mm lanyard badge: logo on top, texts, flag, DMUN logo at the bottom. */
class PDFVerticalBadgeGenerator extends BadgeGenerator {
	protected readonly pageSize: [number, number] = [155.91, 241.0];
	protected readonly fontSize = { title: 11, heading: 9, normal: 7 };

	protected layout(width: number, height: number): BadgeLayout {
		const CENTERLINE = width / 2;
		const IMG_WIDTH = width - IMG_MARGIN_SIDE * 2;
		const IMG_HEIGHT = IMG_WIDTH * 0.75;
		return {
			flag: { x: IMG_MARGIN_SIDE, y: IMG_MARGIN_BOTTOM, width: IMG_WIDTH, height: IMG_HEIGHT },
			logo: {
				x: CENTERLINE - LOGO_IMG_WIDTH / 2,
				y: height - LOGO_MARGIN_TOP - LOGO_IMG_HEIGHT,
				width: LOGO_IMG_WIDTH,
				height: LOGO_IMG_HEIGHT
			},
			barcode: {
				x: CENTERLINE - IMG_WIDTH / 2,
				y: IMG_MARGIN_BOTTOM - BARCODE_GAP - BARCODE_HEIGHT,
				width: IMG_WIDTH,
				height: BARCODE_HEIGHT
			},
			titleY: height - 85,
			nameY: height - 98,
			pronounsY: height - 108
		};
	}

	protected async drawBranding(): Promise<void> {
		// The DMUN brand already shows this logo at the top
		if (this.brand === 'DMUN') return;
		const CENTERLINE = this.page.getSize().width / 2;
		await this.drawOptionalImage(cdnProxyUrl(CDN_ASSETS.dmunLogo), (dmunLogo) =>
			drawImageContained(this.page, dmunLogo, {
				x: CENTERLINE - DMUN_LOGO_WIDTH / 2,
				y: DMUN_MARGIN_BOTTOM,
				width: DMUN_LOGO_WIDTH,
				height: DMUN_LOGO_HEIGHT
			})
		);
	}
}

export async function generateVerticalBadgePDF(
	fileData: ResolvedTableSchema,
	brand: Brand,
	reporter: GenerationReporter,
	showTrimBorder: boolean = false
): Promise<Uint8Array> {
	const pdfDoc = await PDFDocument.create();
	return generateBadgePDF(
		PDFVerticalBadgeGenerator,
		pdfDoc,
		fileData,
		brand,
		reporter,
		showTrimBorder
	);
}
