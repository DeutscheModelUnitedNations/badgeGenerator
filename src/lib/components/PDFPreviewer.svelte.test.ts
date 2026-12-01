import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/svelte';
import { WarningType, type GenerationReporter } from '$lib/generationEvents';

const { generatePDFInWorker } = vi.hoisted(() => ({ generatePDFInWorker: vi.fn() }));
vi.mock('$lib/pdfWorkerClient', () => ({ generatePDFInWorker }));

import PDFPreviewer from './PDFPreviewer.svelte';

const row = { name: 'Max', countryAlpha2Code: 'DE' };
const props = {
	fileData: [row, { name: 'Erika', countryName: 'Club', alternativeImage: 'logo' }],
	brand: 'DMUN' as const,
	type: 'PLACARD' as const,
	downloadFilename: 'placards.pdf',
	loading: false
};

/** A generation that the test finishes by hand */
function pendingGeneration() {
	let reporter!: GenerationReporter;
	let signal!: AbortSignal;
	let resolve!: (bytes: Uint8Array) => void;
	let reject!: (error: unknown) => void;
	generatePDFInWorker.mockImplementationOnce((_params, r, s) => {
		reporter = r;
		signal = s;
		return new Promise((res, rej) => {
			resolve = res;
			reject = rej;
			s.addEventListener('abort', () => rej(new DOMException('aborted', 'AbortError')));
		});
	});
	return {
		get reporter() {
			return reporter;
		},
		get signal() {
			return signal;
		},
		resolve: (bytes: Uint8Array) => resolve(bytes),
		reject: (error: unknown) => reject(error)
	};
}

const createButton = () => screen.getByRole('button', { name: /PDF erstellen/ });

beforeEach(() => {
	generatePDFInWorker.mockReset();
	Object.assign(URL, { createObjectURL: vi.fn(() => 'blob:pdf'), revokeObjectURL: vi.fn() });
});

describe('PDFPreviewer', () => {
	it('summarizes the dataset', () => {
		render(PDFPreviewer, props);
		const badges = document.querySelectorAll('.badge');
		expect([...badges].map((b) => b.textContent?.trim())).toEqual(['2', '1', '1']);
		expect(screen.queryByText(/Großer Datensatz/)).not.toBeInTheDocument();
	});

	it('warns about large datasets', () => {
		render(PDFPreviewer, { ...props, fileData: Array(300).fill(row) });
		expect(screen.getByText('Großer Datensatz (300 Reihen).')).toBeInTheDocument();
	});

	it('lists validation errors instead of generating', () => {
		render(PDFPreviewer, { ...props, fileData: [{ name: 'Max' }] });
		expect(screen.getByText('Datenvalidierung Fehlgeschlagen')).toBeInTheDocument();
		expect(screen.queryByRole('button', { name: /PDF erstellen/ })).not.toBeInTheDocument();
	});

	it('shows progress, then the PDF with warnings, and downloads it', async () => {
		const run = pendingGeneration();
		render(PDFPreviewer, props);
		await fireEvent.click(createButton());

		run.reporter.progress(1, 2);
		await waitFor(() => expect(screen.getByText('1/2')).toBeInTheDocument());
		expect(screen.getByText('50%')).toBeInTheDocument();
		run.reporter.saving();
		expect(await screen.findByText('PDF wird zusammengesetzt …')).toBeInTheDocument();
		run.reporter.warning({
			type: WarningType.IMAGE,
			message: 'Bild fehlt',
			details: 'logo',
			path: ['1', 'alternativeImage']
		});
		run.resolve(new Uint8Array([1, 2]));

		expect(await screen.findByText('Bild fehlt')).toBeInTheDocument();
		expect(screen.getByText('3')).toBeInTheDocument(); // row 1 is spreadsheet line 3
		expect(screen.getByText('alternativeImage')).toBeInTheDocument();
		expect(document.querySelector('embed')).toHaveAttribute('src', 'blob:pdf');

		const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
		await fireEvent.click(screen.getByRole('button', { name: /PDF herunterladen/ }));
		expect(click).toHaveBeenCalled();
		click.mockRestore();
	});

	it('reports generation errors', async () => {
		vi.spyOn(console, 'error').mockImplementation(() => {});
		generatePDFInWorker.mockRejectedValueOnce(new Error('Worker kaputt'));
		render(PDFPreviewer, props);
		await fireEvent.click(createButton());
		expect(await screen.findByText('Worker kaputt')).toBeInTheDocument();

		generatePDFInWorker.mockRejectedValueOnce('seltsam');
		await fireEvent.click(createButton());
		expect(await screen.findByText('seltsam')).toBeInTheDocument();
	});

	it('cancels a running generation', async () => {
		const run = pendingGeneration();
		render(PDFPreviewer, props);
		await fireEvent.click(createButton());
		await fireEvent.click(screen.getByRole('button', { name: /Abbrechen/ }));
		expect(run.signal.aborted).toBe(true);
		expect(await screen.findByRole('button', { name: /PDF erstellen/ })).toBeInTheDocument();
		expect(screen.queryByText(/konnte nicht erstellt werden/)).not.toBeInTheDocument();
	});

	it('discards the PDF when an option changes', async () => {
		generatePDFInWorker.mockResolvedValueOnce(new Uint8Array([1]));
		const { rerender } = render(PDFPreviewer, props);
		await fireEvent.click(createButton());
		expect(await screen.findByText('PDF erfolgreich erstellt!')).toBeInTheDocument();
		await rerender({ brand: 'UN' });
		expect(await screen.findByRole('button', { name: /PDF erstellen/ })).toBeInTheDocument();
		expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:pdf');
	});

	it('aborts the generation when removed', async () => {
		const run = pendingGeneration();
		const { unmount } = render(PDFPreviewer, props);
		await fireEvent.click(createButton());
		unmount();
		expect(run.signal.aborted).toBe(true);
	});
});
