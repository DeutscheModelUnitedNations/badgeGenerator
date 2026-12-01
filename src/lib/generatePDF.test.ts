import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { generatePDF, type GeneratePDFParams } from './generatePDF';
import type { TableSchema } from './tableSchema';
import {
	describePdf,
	makeTemplatePdf,
	recordingReporter,
	stubPdfFetch
} from './testing/pdfFixtures';

const rows: TableSchema = [
	{
		name: 'Max Mustermann',
		committee: 'Sicherheitsrat',
		countryAlpha2Code: 'de',
		pronouns: 'er/ihm',
		id: '12345',
		mediaConsentStatus: 'PARTIALLY_ALLOWED'
	},
	{
		name: 'Olena',
		countryAlpha2Code: 'UA',
		countryName: 'Україна',
		mediaConsentStatus: 'NOT_ALLOWED'
	},
	{ committee: 'Generalversammlung', alternativeImage: 'dmun', countryName: 'DMUN e.V.' },
	{
		name: 'Erika',
		alternativeImage: 'custom',
		countryName: 'Presse',
		mediaConsentStatus: 'ALLOWED_ALL'
	},
	{ name: 'Kein Bild', countryAlpha2Code: 'zz', countryName: 'Nirgendwo' },
	{ name: 'Sehr '.repeat(40) + 'langer Name', countryAlpha2Code: 'fr' }
];

async function run(params: Omit<GeneratePDFParams, 'fileData'>) {
	const reporter = recordingReporter();
	const bytes = await generatePDF({ fileData: rows, ...params }, reporter);
	return {
		pages: await describePdf(bytes),
		progress: reporter.progress.mock.calls,
		saving: reporter.saving.mock.calls.length,
		warnings: reporter.warning.mock.calls.map(([w]) => w)
	};
}

beforeAll(async () => {
	vi.useFakeTimers({ toFake: ['Date'] });
	vi.setSystemTime(new Date('2026-03-01T12:00:00Z'));
	vi.spyOn(console, 'error').mockImplementation(() => {});
	vi.spyOn(console, 'warn').mockImplementation(() => {});
	await stubPdfFetch();
});

afterAll(() => {
	vi.useRealTimers();
	vi.unstubAllGlobals();
	vi.restoreAllMocks();
});

describe('generatePDF output', () => {
	it.each([
		['PLACARD', 'MUN-SH'],
		['PLACARD', 'UN'],
		['VERTICAL_BADGE', 'MUNBW'],
		['VERTICAL_BADGE', 'DMUN'],
		['HORIZONTAL_BADGE', 'MUN-SH'],
		['HORIZONTAL_BADGE', 'DMUN'],
		['HORIZONTAL_BADGE', 'UN'],
		['FLAG', 'DMUN']
	] as const)('%s for %s matches the reference output', async (type, brand) => {
		expect(await run({ type, brand })).toMatchSnapshot();
	});

	it.each(['VERTICAL_BADGE', 'HORIZONTAL_BADGE', 'FLAG'] as const)(
		'%s draws a trim border when enabled',
		async (type) => {
			expect(await run({ type, brand: 'MUNBW', showTrimBorder: true })).toMatchSnapshot();
		}
	);

	it.each([
		['front', 1],
		['back', 1],
		['both', 2],
		['both', 1]
	] as const)('PLACARD with %s template (%i template pages)', async (mode, pageCount) => {
		const templateBytes = await makeTemplatePdf(pageCount);
		expect(
			await run({ type: 'PLACARD', brand: 'DMUN', placardTemplate: { templateBytes, mode } })
		).toMatchSnapshot();
	});

	it('resolves country names in the requested language', async () => {
		const result = await run({ type: 'FLAG', brand: 'DMUN', countryNameLanguage: 'eng' });
		expect(result.pages).toHaveLength(rows.length);
	});

	it('rejects unknown PDF types', async () => {
		await expect(
			generatePDF({ fileData: rows, brand: 'DMUN', type: 'POSTER' as never })
		).rejects.toThrow('PDF type not supported');
	});
});

describe('generatePDF sheet layout', () => {
	const pageSizes = async (bytes: Uint8Array) => {
		const { PDFDocument } = await import('pdf-lib');
		return (await PDFDocument.load(bytes)).getPages().map((p) => {
			const { width, height } = p.getSize();
			return [Math.round(width), Math.round(height)];
		});
	};

	it('arranges badges on A4 sheets', async () => {
		const bytes = await generatePDF({
			fileData: rows,
			brand: 'DMUN',
			type: 'VERTICAL_BADGE',
			sheetLayout: 'a4'
		});
		expect(await pageSizes(bytes)).toEqual([[842, 595]]);
	});

	it('keeps placards on their own pages', async () => {
		const bytes = await generatePDF({
			fileData: rows.slice(0, 2),
			brand: 'DMUN',
			type: 'PLACARD',
			sheetLayout: 'a4'
		});
		expect(await pageSizes(bytes)).toEqual([
			[842, 595],
			[842, 595]
		]);
	});
});
