import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/svelte';

const { generatePDFInWorker, renderFirstPage } = vi.hoisted(() => ({
	generatePDFInWorker: vi.fn(),
	renderFirstPage: vi.fn()
}));
vi.mock('$lib/pdfWorkerClient', () => ({ generatePDFInWorker }));
vi.mock('$lib/ui/pdfRender', () => ({ renderFirstPage }));

import { WizardState } from '$lib/stores/wizard.svelte';
import DesignStep from './DesignStep.svelte';

beforeEach(() => {
	generatePDFInWorker.mockReset().mockResolvedValue(new Uint8Array([1]));
	renderFirstPage.mockReset().mockResolvedValue(undefined);
});

function setup(
	rows: Parameters<WizardState['load']>[0] = [
		{ name: 'Max', countryAlpha2Code: 'DE' },
		{ name: 'Maximiliane Mustermann-Beispiel', countryName: 'Frankreich', countryAlpha2Code: 'FR' },
		{ name: 'Al', countryAlpha2Code: 'IS' }
	]
) {
	const wizard = new WizardState();
	wizard.load(rows, 'x');
	wizard.goTo('design');
	render(DesignStep, { wizard });
	return wizard;
}

const lastPreviewRow = () => generatePDFInWorker.mock.lastCall![0].fileData[0].name;

describe('DesignStep', () => {
	it('shows only the settings the chosen products use', async () => {
		const wizard = setup();
		expect(screen.getByText('Länderschild-Vorlage')).toBeInTheDocument();
		expect(screen.queryByText('Schnittrand anzeigen')).not.toBeInTheDocument();
		expect(screen.getByText(/Bei 2 Schildern ist kein Ländername/)).toBeInTheDocument();

		await fireEvent.click(screen.getByRole('checkbox', { name: /^Flagge/ }));
		await fireEvent.click(screen.getByRole('checkbox', { name: /^Länderschild/ }));
		expect(wizard.design.types).toEqual(['FLAG']);
		expect(screen.queryByText('Konferenz / Branding')).not.toBeInTheDocument();
		expect(screen.queryByText('Länderschild-Vorlage')).not.toBeInTheDocument();

		// The last product cannot be deselected
		await fireEvent.click(screen.getByRole('checkbox', { name: /^Flagge/ }));
		expect(wizard.design.types).toEqual(['FLAG']);

		await fireEvent.click(screen.getByRole('checkbox', { name: /Schnittrand anzeigen/ }));
		expect(wizard.design.showTrimBorder).toBe(true);
		await fireEvent.change(screen.getByLabelText('Sprache der Ländernamen'), {
			target: { value: 'eng' }
		});
		expect(wizard.design.countryNameLanguage).toBe('eng');
		expect(screen.getByText(/Flagge: 10 pro Blatt/)).toBeInTheDocument();
	});

	it('renders a live preview of the chosen row', async () => {
		const wizard = setup();
		await waitFor(() => expect(renderFirstPage).toHaveBeenCalledTimes(1));
		expect(lastPreviewRow()).toBe('Max');

		await fireEvent.click(screen.getByRole('button', { name: 'Nächstes Schild' }));
		await waitFor(() => expect(lastPreviewRow()).toBe('Maximiliane Mustermann-Beispiel'));
		await fireEvent.click(screen.getByRole('button', { name: 'Vorheriges Schild' }));
		await waitFor(() => expect(lastPreviewRow()).toBe('Max'));
		await fireEvent.click(screen.getByRole('button', { name: /Längsten Namen zeigen/ }));
		await waitFor(() => expect(lastPreviewRow()).toBe('Maximiliane Mustermann-Beispiel'));
		vi.spyOn(Math, 'random').mockReturnValue(0.99);
		await fireEvent.click(screen.getByRole('button', { name: /Zufälliges Schild/ }));
		await waitFor(() => expect(lastPreviewRow()).toBe('Al'));
		vi.restoreAllMocks();

		await fireEvent.click(screen.getByRole('checkbox', { name: /Namensschild quer/ }));
		await fireEvent.click(screen.getByRole('tab', { name: 'Namensschild quer' }));
		await waitFor(() =>
			expect(generatePDFInWorker.mock.lastCall![0]).toMatchObject({
				type: 'HORIZONTAL_BADGE',
				sheetLayout: 'single'
			})
		);
		await fireEvent.click(screen.getByRole('radio', { name: /United Nations/ }));
		await waitFor(() => expect(generatePDFInWorker.mock.lastCall![0].brand).toBe('UN'));
		expect(wizard.design.brand).toBe('UN');

		await fireEvent.click(screen.getByRole('button', { name: '2 PDFs erstellen' }));
		expect(wizard.step).toBe('download');
	});

	it('uses an uploaded placard template', async () => {
		const { PDFDocument } = await import('pdf-lib');
		const doc = await PDFDocument.create();
		doc.addPage();
		doc.addPage();
		const file = new File([(await doc.save()) as BlobPart], 'vorlage.pdf', {
			type: 'application/pdf'
		});
		const wizard = setup();
		const input = document.querySelector('input[accept="application/pdf"]') as HTMLInputElement;
		Object.defineProperty(input, 'files', { value: [file], configurable: true });
		await fireEvent.change(input);
		expect(
			await screen.findByText(/Vorlage geladen: vorlage.pdf \(2 Seiten\)/)
		).toBeInTheDocument();
		await fireEvent.click(screen.getByRole('tab', { name: 'Beides' }));
		expect(wizard.template.mode).toBe('both');
		await waitFor(() =>
			expect(generatePDFInWorker.mock.lastCall![0].placardTemplate).toMatchObject({ mode: 'both' })
		);
		await fireEvent.click(screen.getByRole('button', { name: 'Vorlage entfernen' }));
		expect(wizard.template.state.bytes).toBeNull();
	});

	it('shows preview errors', async () => {
		generatePDFInWorker.mockRejectedValue(new Error('kaputt'));
		setup();
		expect(await screen.findByText('Vorschau fehlgeschlagen: kaputt')).toBeInTheDocument();
	});

	it('ignores aborted previews', async () => {
		generatePDFInWorker.mockRejectedValue(new DOMException('x', 'AbortError'));
		setup();
		await waitFor(() => expect(generatePDFInWorker).toHaveBeenCalled());
		expect(screen.queryByText(/Vorschau fehlgeschlagen/)).not.toBeInTheDocument();
	});
});
