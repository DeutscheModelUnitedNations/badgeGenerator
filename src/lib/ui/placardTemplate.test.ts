import { describe, expect, it } from 'vitest';
import { PDFDocument } from 'pdf-lib';
import {
	downloadFilename,
	emptyTemplateState,
	loadTemplate,
	placardTemplateOptions
} from './placardTemplate';

async function pdfFile(pages: number, name = 'vorlage.pdf') {
	const doc = await PDFDocument.create();
	for (let i = 0; i < pages; i++) doc.addPage();
	return new File([(await doc.save()) as BlobPart], name, { type: 'application/pdf' });
}

describe('loadTemplate', () => {
	it('clears the template when no file is selected', async () => {
		expect(await loadTemplate(undefined)).toEqual(emptyTemplateState());
	});

	it('rejects files that are not PDFs', async () => {
		const file = new File(['x'], 'x.txt', { type: 'text/plain' });
		expect(await loadTemplate(file)).toEqual(emptyTemplateState('Bitte eine PDF-Datei hochladen.'));
	});

	it('rejects unreadable PDFs', async () => {
		const file = new File(['kein pdf'], 'x.pdf', { type: 'application/pdf' });
		expect((await loadTemplate(file)).error).toMatch(/konnte nicht gelesen werden/);
	});

	it('loads a valid PDF with its page count', async () => {
		const file = await pdfFile(2);
		const state = await loadTemplate(file);
		expect(state).toMatchObject({ file, pageCount: 2, error: null });
		expect(state.bytes).toBeInstanceOf(Uint8Array);
	});
});

describe('placardTemplateOptions', () => {
	const bytes = new Uint8Array([1]);
	const loaded = (pageCount: number) => ({ file: null, bytes, pageCount, error: null });

	it('is only used for placards with a loaded template', () => {
		expect(placardTemplateOptions('FLAG', loaded(1), 'front')).toBeUndefined();
		expect(placardTemplateOptions('PLACARD', emptyTemplateState(), 'front')).toBeUndefined();
		expect(placardTemplateOptions('PLACARD', loaded(1), 'back')).toEqual({
			templateBytes: bytes,
			mode: 'back'
		});
	});

	it('needs two pages for mode "both"', () => {
		expect(placardTemplateOptions('PLACARD', loaded(1), 'both')).toBeUndefined();
		expect(placardTemplateOptions('PLACARD', loaded(2), 'both')).toEqual({
			templateBytes: bytes,
			mode: 'both'
		});
	});
});

it('downloadFilename names the file after the PDF type', () => {
	expect(downloadFilename('PLACARD')).toBe('placards.pdf');
	expect(downloadFilename('VERTICAL_BADGE')).toBe('vertical-badges.pdf');
	expect(downloadFilename('HORIZONTAL_BADGE')).toBe('horizontal-badges.pdf');
	expect(downloadFilename('FLAG')).toBe('flag-pages.pdf');
});
