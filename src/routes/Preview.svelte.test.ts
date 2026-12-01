import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/svelte';
import { PDFDocument } from 'pdf-lib';

const { generatePDFInWorker } = vi.hoisted(() => ({ generatePDFInWorker: vi.fn() }));
vi.mock('$lib/pdfWorkerClient', () => ({ generatePDFInWorker }));

import Preview from './Preview.svelte';

const fileData = [{ name: 'Max', countryAlpha2Code: 'DE' }];

beforeEach(() => {
	localStorage.clear();
	generatePDFInWorker.mockReset().mockResolvedValue(new Uint8Array([1]));
	Object.assign(URL, { createObjectURL: vi.fn(() => 'blob:pdf'), revokeObjectURL: vi.fn() });
});

async function pdfFile(pages: number) {
	const doc = await PDFDocument.create();
	for (let i = 0; i < pages; i++) doc.addPage();
	return new File([(await doc.save()) as BlobPart], 'vorlage.pdf', { type: 'application/pdf' });
}

function selectTemplate(container: HTMLElement, files: File[]) {
	const input = container.querySelector('input[accept="application/pdf"]') as HTMLInputElement;
	Object.defineProperty(input, 'files', { value: files, configurable: true });
	return fireEvent.change(input);
}

const generate = async () => {
	await fireEvent.click(screen.getByRole('button', { name: /PDF erstellen/ }));
	await screen.findByText('PDF erfolgreich erstellt!');
	return generatePDFInWorker.mock.lastCall![0];
};

describe('Preview', () => {
	it('switches options and passes them to the generator', async () => {
		render(Preview, { fileData });
		expect(screen.queryByRole('tab', { name: 'Mit Schnittrand' })).not.toBeInTheDocument();
		expect(await generate()).toMatchObject({ type: 'PLACARD', brand: 'MUN-SH', fileData });

		await fireEvent.click(screen.getByRole('tab', { name: 'Flagge' }));
		expect(screen.queryByRole('tab', { name: 'DMUN' })).not.toBeInTheDocument();
		await fireEvent.click(screen.getByRole('tab', { name: 'Mit Schnittrand' }));
		await fireEvent.click(screen.getByRole('tab', { name: 'Namensschild Quer' }));
		await fireEvent.click(screen.getByRole('tab', { name: 'DMUN' }));
		expect(await generate()).toMatchObject({
			type: 'HORIZONTAL_BADGE',
			brand: 'DMUN',
			showTrimBorder: true,
			placardTemplate: undefined
		});
		expect(JSON.parse(localStorage.getItem('badge-generator-type')!)).toBe('HORIZONTAL_BADGE');
	});

	it('selects the country name language', async () => {
		render(Preview, { fileData });
		const toggle = screen.getByRole('button', { name: /Ländernamen-Sprache: Deutsch/ });
		await fireEvent.click(toggle);
		await fireEvent.click(screen.getByRole('button', { name: 'English' }));
		expect(screen.getByRole('button', { name: 'English' })).toHaveClass('btn-primary');
		expect(
			screen.getByRole('button', { name: /Ländernamen-Sprache: English/ })
		).toBeInTheDocument();
		await fireEvent.click(toggle);
		expect(screen.queryByRole('button', { name: 'English' })).not.toBeInTheDocument();
		expect(await generate()).toMatchObject({ countryNameLanguage: 'eng' });
	});

	it('uses an uploaded placard template', async () => {
		const { container } = render(Preview, { fileData });
		await selectTemplate(container, [new File(['x'], 'x.txt', { type: 'text/plain' })]);
		expect(await screen.findByText('Bitte eine PDF-Datei hochladen.')).toBeInTheDocument();

		await selectTemplate(container, [await pdfFile(1)]);
		expect(await screen.findByText(/Vorlage geladen: vorlage.pdf \(1 Seite\)/)).toBeInTheDocument();
		expect(screen.getByText(/als Hintergrund auf der Vorderseite/)).toBeInTheDocument();
		expect((await generate()).placardTemplate).toMatchObject({ mode: 'front' });

		await fireEvent.click(screen.getByRole('tab', { name: 'Rückseite' }));
		expect(screen.getByText(/als Rückseite eingefügt/)).toBeInTheDocument();
		await fireEvent.click(screen.getByRole('tab', { name: 'Beides' }));
		expect(screen.getByText(/mindestens 2 Seiten/)).toBeInTheDocument();
		expect(screen.getByText(/Seite 2 als Rückseite/)).toBeInTheDocument();
		expect((await generate()).placardTemplate).toBeUndefined();

		// A one-page template switches "Beides" back to the front page
		await selectTemplate(container, [await pdfFile(1)]);
		await waitFor(() =>
			expect(screen.getByRole('tab', { name: 'Vorderseite' })).toHaveClass('tab-active')
		);

		// The template survives switching to another PDF type and back
		await fireEvent.click(screen.getByRole('tab', { name: 'Flagge' }));
		await fireEvent.click(screen.getByRole('tab', { name: 'Länderschild' }));
		expect(screen.getByText(/Vorlage geladen/)).toBeInTheDocument();

		await fireEvent.click(screen.getByRole('button', { name: 'Vorlage entfernen' }));
		expect(screen.queryByText(/Vorlage geladen/)).not.toBeInTheDocument();
		await selectTemplate(container, [await pdfFile(2)]);
		expect(await screen.findByText(/\(2 Seiten\)/)).toBeInTheDocument();
		await selectTemplate(container, []);
		await waitFor(() => expect(screen.queryByText(/Vorlage geladen/)).not.toBeInTheDocument());
	});
});
