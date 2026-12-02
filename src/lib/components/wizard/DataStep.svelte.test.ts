import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/svelte';
import { WizardState } from '$lib/stores/wizard.svelte';
import DataStep from './DataStep.svelte';

const fetchMock = vi.fn();
vi.stubGlobal('fetch', fetchMock);

beforeEach(() => {
	localStorage.clear();
	fetchMock.mockReset();
});

function setup() {
	const wizard = new WizardState();
	const view = render(DataStep, { wizard });
	return { wizard, ...view };
}

function paste(text: string, target: EventTarget = window) {
	const event = new Event('paste', { bubbles: true, cancelable: true });
	Object.assign(event, { clipboardData: { files: [], getData: () => text } });
	target.dispatchEvent(event);
}

describe('DataStep', () => {
	it('loads cells pasted anywhere on the page', async () => {
		const { wizard } = setup();
		paste('name\tcountryAlpha2Code\nMax\tde');
		await waitFor(() => expect(wizard.step).toBe('review'));
		expect(wizard.rows[0].data).toEqual({ name: 'Max', countryAlpha2Code: 'DE' });
		expect(wizard.sourceName).toBe('Eingefügte Tabelle');
	});

	it('ignores pastes into form fields', async () => {
		const { wizard } = setup();
		await fireEvent.click(screen.getByRole('button', { name: /Einzeln eingeben/ }));
		paste('name\nMax', screen.getByPlaceholderText('Max Mustermann'));
		expect(wizard.rows).toHaveLength(0);
	});

	it('pastes with the button and shows errors', async () => {
		const readText = vi.fn().mockResolvedValueOnce('').mockRejectedValueOnce(new Error('denied'));
		Object.assign(navigator, { clipboard: { readText } });
		setup();
		await fireEvent.click(screen.getByRole('button', { name: /Einfügen/ }));
		expect(await screen.findByText('Die Zwischenablage ist leer.')).toBeInTheDocument();
		await fireEvent.click(screen.getByRole('button', { name: /Einfügen/ }));
		expect(await screen.findByText('Die Zwischenablage ist leer.')).toBeInTheDocument();
	});

	it('asks for the column mapping and suggests it again', async () => {
		const { wizard } = setup();
		paste('Wer\tWo\nMax\tFR');
		expect(await screen.findAllByText(/Keine Spalte ist als/)).toHaveLength(2);
		await fireEvent.change(screen.getByLabelText('Bedeutung der Spalte Wer'), {
			target: { value: 'name' }
		});
		await fireEvent.change(screen.getByLabelText('Bedeutung der Spalte Wo'), {
			target: { value: 'name' }
		});
		expect(screen.getByLabelText('Bedeutung der Spalte Wer')).toHaveValue('');
		await fireEvent.change(screen.getByLabelText('Bedeutung der Spalte Wer'), {
			target: { value: 'countryAlpha2Code' }
		});
		await fireEvent.change(screen.getByLabelText('Bedeutung der Spalte Wo'), {
			target: { value: '' }
		});
		await fireEvent.change(screen.getByLabelText('Bedeutung der Spalte Wo'), {
			target: { value: 'committee' }
		});
		await fireEvent.click(screen.getByRole('button', { name: /1 Zeilen übernehmen/ }));
		expect(wizard.rows[0].data).toEqual({ countryAlpha2Code: 'MAX', committee: 'FR' });

		// The same headers get the remembered mapping as suggestion
		paste('Wer\tWo\nErika\tDE');
		expect(await screen.findByLabelText('Bedeutung der Spalte Wo')).toHaveValue('committee');
	});

	it('cancels the mapping and explains a missing country column', async () => {
		setup();
		paste('Name\tNotiz\nMax\t');
		expect(await screen.findByText(/Ländercode, Ländername oder Bild/)).toBeInTheDocument();
		expect(screen.getByText('(leer)')).toBeInTheDocument();
		await fireEvent.click(screen.getByRole('button', { name: 'Abbrechen' }));
		expect(screen.queryByRole('heading', { name: 'Spalten zuordnen' })).not.toBeInTheDocument();

		paste('Name\tLand\nMax\tFrankreich');
		expect(await screen.findByText(/Ohne Ländercode/)).toBeInTheDocument();
	});

	it('loads the example data', async () => {
		fetchMock.mockResolvedValueOnce(new Response('name,countryAlpha2Code\nMax,de\n'));
		const { wizard } = setup();
		await fireEvent.click(screen.getByRole('button', { name: /Beispieldaten/ }));
		await waitFor(() => expect(wizard.sourceName).toBe('Beispieldaten'));
	});

	it('explains a failing example download', async () => {
		fetchMock.mockResolvedValueOnce(new Response('', { status: 500 }));
		setup();
		await fireEvent.click(screen.getByRole('button', { name: /Beispieldaten/ }));
		expect(
			await screen.findByText('Das Beispiel konnte nicht geladen werden.')
		).toBeInTheDocument();
	});

	it('creates a dataset from a single entry', async () => {
		const { wizard } = setup();
		await fireEvent.click(screen.getByRole('button', { name: /Einzeln eingeben/ }));
		await fireEvent.input(screen.getByPlaceholderText('Max Mustermann'), {
			target: { value: 'Max' }
		});
		await fireEvent.click(screen.getByRole('button', { name: /Suchen/ }));
		const picker = within(screen.getAllByRole('dialog').at(-1)!);
		await fireEvent.click(picker.getByRole('button', { name: /^Frankreich/ }));
		await fireEvent.click(screen.getByRole('button', { name: /Übernehmen/ }));
		expect(wizard.sourceName).toBe('Einzeleingabe');
		expect(wizard.rows[0].data).toMatchObject({ name: 'Max', countryAlpha2Code: 'FR' });
	});

	it('drops a file and offers templates', async () => {
		const { wizard, container } = setup();
		const zone = screen.getByRole('button', { name: 'Teilnehmendenliste hochladen' });
		await fireEvent.dragEnter(zone);
		expect(screen.getByText('Datei loslassen')).toBeInTheDocument();
		await fireEvent.dragLeave(zone);
		const file = new File(['name,countryAlpha2Code\nMax,DE\n'], 'a.csv');
		await fireEvent.drop(zone, { dataTransfer: { files: [file] } });
		await waitFor(() => expect(wizard.rows).toHaveLength(1));
		wizard.step = 'data';
		await waitFor(() => expect(screen.getByText(/Aktueller Datensatz: a.csv/)).toBeInTheDocument());

		const broken = new File([new Uint8Array([0x50, 0x4b, 3, 4])], 'kaputt.xlsx');
		const input = container.querySelector('[data-testid=spreadsheet-input]') as HTMLInputElement;
		Object.defineProperty(input, 'files', { value: [broken], configurable: true });
		await fireEvent.change(input);
		expect(await screen.findByRole('alert')).toHaveTextContent('konnte nicht gelesen werden');
		expect(screen.getByRole('button', { name: /Vorlage herunterladen/ })).toBeInTheDocument();
	});
});
