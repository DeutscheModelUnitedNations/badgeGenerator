import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/svelte';
import { WarningType, type GenerationReporter } from '$lib/generationEvents';

const { generatePDFInWorker } = vi.hoisted(() => ({ generatePDFInWorker: vi.fn() }));
vi.mock('$lib/pdfWorkerClient', () => ({ generatePDFInWorker }));

import { WizardState } from '$lib/stores/wizard.svelte';
import DownloadStep from './DownloadStep.svelte';

const createObjectURL = vi.fn(() => 'blob:pdf');

beforeEach(() => {
	generatePDFInWorker.mockReset().mockResolvedValue(new Uint8Array([1, 2]));
	createObjectURL.mockClear();
	Object.assign(URL, { createObjectURL, revokeObjectURL: vi.fn() });
});

function setup(rowCount = 2, types: WizardState['design']['types'] = ['PLACARD', 'FLAG']) {
	const wizard = new WizardState();
	wizard.load(
		Array.from({ length: rowCount }, (_, i) => ({ name: `P${i}`, countryAlpha2Code: 'DE' })),
		'x'
	);
	wizard.design.types = types;
	wizard.rows[0].selected = rowCount < 3;
	wizard.goTo('download');
	const view = render(DownloadStep, { wizard });
	return { wizard, ...view };
}

describe('DownloadStep', () => {
	it('generates every product and bundles them as ZIP', async () => {
		const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
		setup();
		await waitFor(() => expect(screen.getAllByText('Fertig')).toHaveLength(2));
		expect(generatePDFInWorker.mock.calls.map(([p]) => p.type)).toEqual(['PLACARD', 'FLAG']);

		await fireEvent.click(screen.getAllByRole('button', { name: /^Herunterladen/ })[0]);
		await fireEvent.click(screen.getByRole('button', { name: /Alle als ZIP/ }));
		expect(click).toHaveBeenCalledTimes(2);
		const zip = (createObjectURL.mock.calls.at(-1) as unknown as [Blob])[0];
		expect(zip.type).toBe('application/zip');

		await fireEvent.click(screen.getAllByRole('button', { name: /Ansehen/ })[1]);
		expect(screen.getByTitle(/PDF: Flaggen_/)).toBeInTheDocument();

		await fireEvent.click(screen.getByRole('button', { name: /Neu erstellen/ }));
		await waitFor(() => expect(generatePDFInWorker).toHaveBeenCalledTimes(4));
		click.mockRestore();
	});

	it('shows progress and warnings that lead back to the row', async () => {
		let reporter!: GenerationReporter;
		let finish!: (bytes: Uint8Array) => void;
		generatePDFInWorker.mockImplementation(
			(_, r: GenerationReporter) =>
				new Promise((resolve) => {
					reporter = r;
					finish = resolve;
				})
		);
		const { wizard } = setup(400, ['VERTICAL_BADGE']);
		expect(await screen.findByText(/Großer Datensatz \(399 Schilder\)/)).toBeInTheDocument();

		const startedAt = Date.now();
		vi.spyOn(Date, 'now').mockReturnValue(startedAt + 10_000);
		reporter.progress(100, 399);
		reporter.warning({
			type: WarningType.SUPERSET,
			message: 'Zu lang.',
			details: 'P5',
			path: ['4', 'name']
		});
		for (let i = 0; i < 9; i++)
			reporter.warning({ type: WarningType.IMAGE, message: 'Bild fehlt.', path: [] });
		expect(await screen.findByText(/100\/399 · 25 %/)).toBeInTheDocument();
		expect(screen.getByText(/noch ca\. \d+ s/)).toBeInTheDocument();
		reporter.saving();
		expect(await screen.findByText('PDF wird zusammengesetzt …')).toBeInTheDocument();
		vi.restoreAllMocks();
		finish(new Uint8Array([1]));

		expect(await screen.findByText(/10 Hinweise/)).toBeInTheDocument();
		expect(screen.getByText('… und 2 weitere.')).toBeInTheDocument();
		expect(screen.getByText('„P5“')).toBeInTheDocument();
		await fireEvent.click(screen.getByRole('button', { name: 'Zeile 6 · Name:' }));
		expect(wizard.step).toBe('review');
		expect(wizard.focusRow).toBe(5);
	});

	it('reports errors and can be cancelled', async () => {
		generatePDFInWorker
			.mockRejectedValueOnce(new Error('Kaputt'))
			.mockImplementationOnce(() => new Promise(() => {}));
		setup();
		expect(await screen.findByText('Kaputt')).toBeInTheDocument();
		await fireEvent.click(await screen.findByRole('button', { name: /Abbrechen/ }));
		expect(screen.getByText('Abgebrochen')).toBeInTheDocument();
		expect(screen.queryByRole('button', { name: /Alle als ZIP/ })).not.toBeInTheDocument();
	});

	it('ignores an aborted generation', async () => {
		generatePDFInWorker.mockRejectedValue(new DOMException('x', 'AbortError'));
		setup(2, ['FLAG']);
		await waitFor(() => expect(generatePDFInWorker).toHaveBeenCalled());
		expect(screen.queryByText('Fehler')).not.toBeInTheDocument();
	});
});
