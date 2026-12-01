import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { PDFDocument } from 'pdf-lib';
import { embedImageOnce, getBrandInfo, getRowImageUrl, loadCustomFonts } from './pdfCommon';
import { stubPdfFetch } from './testing/pdfFixtures';

let fetchMock: Awaited<ReturnType<typeof stubPdfFetch>>;
beforeAll(async () => {
	fetchMock = await stubPdfFetch();
});
afterAll(() => vi.unstubAllGlobals());

describe('getRowImageUrl', () => {
	it.each([
		[{ countryAlpha2Code: 'DE' }, '/flags/de.png'],
		[{ alternativeImage: 'Presse Foto' }, '/api/img/Presse%20Foto'],
		[{ alternativeImage: 'dmun-logo' }, 'generated:dmun-flag']
	])('%o → %s', (row, url) => {
		expect(getRowImageUrl(row)).toBe(url);
	});
});

describe('embedImageOnce', () => {
	it('embeds each image once per document', async () => {
		const doc = await PDFDocument.create();
		const calls = fetchMock.mock.calls.length;
		const [a, b] = await Promise.all([
			embedImageOnce(doc, '/flags/once.png'),
			embedImageOnce(doc, '/flags/once.png')
		]);
		expect(a).toBe(b);
		expect(fetchMock.mock.calls.length).toBe(calls + 1);
	});

	it('rejects unsupported image types and failed downloads', async () => {
		const doc = await PDFDocument.create();
		await expect(embedImageOnce(doc, '/api/img/animated')).rejects.toThrow(
			'Unsupported image type'
		);
		await expect(embedImageOnce(doc, '/api/img/missing')).rejects.toThrow('404');
	});
});

describe('loadCustomFonts', () => {
	it('uses Outfit for Latin text and Inter otherwise', async () => {
		const doc = await PDFDocument.create();
		const latin = await loadCustomFonts(doc, ['Côte d’Ivoire', undefined, null]);
		const cyrillic = await loadCustomFonts(doc, ['Україна']);
		expect(latin.regular.name).toMatch(/^Outfit-Regular/);
		expect(cyrillic.bold.name).toMatch(/^Inter-Bold/);
	});
});

describe('getBrandInfo', () => {
	it('names the conference with the current year', () => {
		const year = new Date().getFullYear();
		expect(getBrandInfo('MUN-SH').conferenceName).toBe(`Schleswig-Holstein ${year}`);
		expect(getBrandInfo('MUNBW').conferenceName).toBe(`Baden-Württemberg ${year}`);
		expect(getBrandInfo('UN')).toEqual({ brandLogo: '/logo/un-logo.png', conferenceName: '' });
	});

	it('returns empty values for unknown brands', () => {
		expect(getBrandInfo('OTHER' as never)).toEqual({ brandLogo: '', conferenceName: '' });
	});
});
