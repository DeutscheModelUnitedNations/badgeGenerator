import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/svelte';

const { generatePDFInWorker, renderFirstPage } = vi.hoisted(() => ({
	generatePDFInWorker: vi.fn(),
	renderFirstPage: vi.fn()
}));
vi.mock('$lib/pdfWorkerClient', () => ({ generatePDFInWorker }));
vi.mock('$lib/ui/pdfRender', () => ({ renderFirstPage }));

import Page from './+page.svelte';

const fetchMock = vi.fn();
vi.stubGlobal('fetch', fetchMock);

beforeEach(() => {
	localStorage.clear();
	sessionStorage.clear();
	fetchMock.mockReset().mockResolvedValue(new Response('[]'));
	generatePDFInWorker.mockReset().mockResolvedValue(new Uint8Array([1, 2, 3]));
	renderFirstPage.mockReset().mockResolvedValue(undefined);
	Object.assign(URL, { createObjectURL: vi.fn(() => 'blob:pdf'), revokeObjectURL: vi.fn() });
});
afterEach(() => vi.restoreAllMocks());

const renderPage = (data: Record<string, unknown> = {}) =>
	render(Page, { data: { sessionData: null, ...data } as never });

async function upload(container: HTMLElement, content: string, name = 'liste.csv') {
	const input = container.querySelector('[data-testid=spreadsheet-input]') as HTMLInputElement;
	const file = new File([content], name, { type: 'text/csv' });
	Object.defineProperty(input, 'files', { value: [file], configurable: true });
	await fireEvent.change(input);
}

const stepButton = (name: RegExp) =>
	within(screen.getByRole('navigation', { name: 'Fortschritt' })).getByRole('button', { name });

describe('generator flow', () => {
	it('goes from a messy file to the finished PDFs', async () => {
		const { container } = renderPage();
		expect(screen.getByRole('heading', { name: 'Namens- und Länderschilder' })).toBeInTheDocument();

		await upload(
			container,
			'Vorname;Nachname;Delegation;Gremium\nMax;Muster;Frankreich;GV\nErika;Muster;Atlantis;SR\n'
		);
		expect(await screen.findByRole('heading', { name: 'Spalten zuordnen' })).toBeInTheDocument();
		expect(screen.getByLabelText('Bedeutung der Spalte Vorname')).toHaveValue('firstName');
		await fireEvent.click(screen.getByRole('button', { name: /2 Zeilen übernehmen/ }));

		expect(await screen.findByRole('heading', { name: 'Daten prüfen' })).toBeInTheDocument();
		expect(screen.getByLabelText('Name, Zeile 1')).toHaveValue('Max Muster');
		expect(screen.getByLabelText('Ländercode, Zeile 1')).toHaveValue('FR');
		expect(screen.getByText(/1 Zeile kann so nicht gedruckt werden/)).toBeInTheDocument();
		const next = screen.getByRole('button', { name: /Weiter zur Gestaltung/ });
		expect(next).toBeDisabled();

		await fireEvent.input(screen.getByLabelText('Ländercode, Zeile 2'), {
			target: { value: 'is' }
		});
		expect(screen.getByText(/Alles in Ordnung/)).toBeInTheDocument();
		await fireEvent.click(next);

		expect(await screen.findByRole('heading', { name: 'Gestalten' })).toBeInTheDocument();
		await waitFor(() => expect(renderFirstPage).toHaveBeenCalled());
		expect(generatePDFInWorker.mock.lastCall![0]).toMatchObject({
			type: 'PLACARD',
			sheetLayout: 'single',
			fileData: [expect.objectContaining({ name: 'Max Muster' })]
		});

		await fireEvent.click(screen.getByRole('checkbox', { name: /Namensschild hochkant/ }));
		await fireEvent.click(screen.getByRole('radio', { name: /DMUN/ }));
		await fireEvent.click(screen.getByRole('radio', { name: /Auf A4 anordnen/ }));
		await fireEvent.click(screen.getByRole('button', { name: '2 PDFs erstellen' }));

		expect(await screen.findByRole('heading', { name: 'Herunterladen' })).toBeInTheDocument();
		await waitFor(() => expect(screen.getAllByText('Fertig')).toHaveLength(2));
		const calls = generatePDFInWorker.mock.calls
			.slice(-2)
			.map(([p]) => [p.type, p.brand, p.sheetLayout]);
		expect(calls).toEqual([
			['PLACARD', 'DMUN', 'a4'],
			['VERTICAL_BADGE', 'DMUN', 'a4']
		]);
		expect(screen.getByText(/Namensschilder-hochkant_DMUN_/)).toBeInTheDocument();
		expect(screen.getByText('10 pro A4-Seite.')).toBeInTheDocument();

		// Settings and data survive a reload
		expect(JSON.parse(localStorage.getItem('badge-generator-design')!)).toMatchObject({
			brand: 'DMUN'
		});
		expect(JSON.parse(sessionStorage.getItem('badge-generator-session')!).rows).toHaveLength(2);

		await fireEvent.click(stepButton(/Daten/));
		expect(screen.getByText(/Aktueller Datensatz: liste.csv/)).toBeInTheDocument();
		await fireEvent.click(screen.getByRole('button', { name: /Weiterbearbeiten/ }));
		expect(screen.getByRole('heading', { name: 'Daten prüfen' })).toBeInTheDocument();
	});

	it('restores the previous session', async () => {
		sessionStorage.setItem(
			'badge-generator-session',
			JSON.stringify({
				step: 'review',
				sourceName: 'alt.csv',
				rows: [{ key: 'a', selected: true, data: { name: 'Alt', countryAlpha2Code: 'DE' } }]
			})
		);
		renderPage();
		expect(await screen.findByDisplayValue('Alt')).toBeInTheDocument();
	});

	it('starts with the data from a link', async () => {
		renderPage({ sessionData: { name: 'Erika', countryAlpha2Code: 'de' } });
		expect(await screen.findByDisplayValue('Erika')).toBeInTheDocument();
		expect(screen.getByText(/Daten aus deinem Link/)).toBeInTheDocument();
	});

	it.each([
		['expired', 'Der Link ist abgelaufen. Bitte fordere einen neuen Link an.'],
		['not_found', 'Der Link ist ungültig.'],
		['error', 'Ein Fehler ist aufgetreten.']
	])('explains the token error %s', (tokenError, text) => {
		renderPage({ tokenError });
		expect(screen.getByText(text)).toBeInTheDocument();
	});
});
