import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/svelte';
import { WizardState } from '$lib/stores/wizard.svelte';
import ReviewStep from './ReviewStep.svelte';

const fetchMock = vi.fn();
vi.stubGlobal('fetch', fetchMock);

beforeEach(() => {
	fetchMock
		.mockReset()
		.mockResolvedValue(
			new Response(JSON.stringify([{ title: 'logo', extension: 'png', url: '' }]))
		);
});
afterEach(() => vi.useRealTimers());

function setup(rows: Parameters<WizardState['load']>[0]) {
	const wizard = new WizardState();
	wizard.load(rows, 'liste.csv');
	render(ReviewStep, { wizard });
	return wizard;
}

const nameInputs = () => screen.queryAllByLabelText(/^Name, Zeile/);

describe('ReviewStep', () => {
	it('checks images against the image list', async () => {
		const wizard = setup([{ name: 'A', alternativeImage: 'unbekannt', countryName: 'X' }]);
		expect((await screen.findAllByText(/gibt es nicht in der Bilderliste/)).length).toBeGreaterThan(
			0
		);
		expect(wizard.imageTitles).toEqual(new Set(['logo']));
		await fireEvent.input(screen.getByLabelText('Bild, Zeile 1'), { target: { value: 'logo' } });
		expect(screen.queryByText(/gibt es nicht in der Bilderliste/)).not.toBeInTheDocument();
	});

	it('copes with an unavailable image list', async () => {
		fetchMock.mockReset().mockRejectedValue(new Error('offline'));
		const wizard = setup([{ name: 'A', alternativeImage: 'x', countryName: 'X' }]);
		await Promise.resolve();
		expect(wizard.imageTitles).toBeUndefined();
	});

	it('filters, searches and selects rows', async () => {
		const wizard = setup([
			{ name: 'Max', committee: 'GV', countryAlpha2Code: 'DE' },
			{ name: 'Erika', committee: 'SR', countryAlpha2Code: 'FR' },
			{ name: 'Ohne Land', committee: 'SR' }
		]);
		await fireEvent.input(screen.getByRole('searchbox'), { target: { value: 'erika' } });
		expect(nameInputs()).toHaveLength(1);
		await fireEvent.input(screen.getByRole('searchbox'), { target: { value: '' } });

		await fireEvent.change(screen.getByLabelText('Nach Ausschuss filtern'), {
			target: { value: 'SR' }
		});
		expect(nameInputs()).toHaveLength(2);
		await fireEvent.click(screen.getByLabelText('Alle angezeigten Zeilen auswählen'));
		expect(wizard.selectedIndices).toEqual([0]);
		await fireEvent.change(screen.getByLabelText('Nach Ausschuss filtern'), {
			target: { value: '' }
		});

		await fireEvent.change(screen.getByLabelText('Zeilen filtern'), {
			target: { value: 'unselected' }
		});
		expect(nameInputs().map((i) => (i as HTMLInputElement).value)).toEqual(['Erika', 'Ohne Land']);
		await fireEvent.change(screen.getByLabelText('Zeilen filtern'), {
			target: { value: 'issues' }
		});
		expect(nameInputs()).toHaveLength(1);
		await fireEvent.change(screen.getByLabelText('Zeilen filtern'), {
			target: { value: 'nothing' }
		});
		await fireEvent.click(screen.getByRole('button', { name: /Zum Drucken/ }));
		expect(nameInputs()).toHaveLength(1);
		await fireEvent.click(screen.getByRole('button', { name: /Zum Drucken/ }));
		expect(nameInputs()).toHaveLength(3);
	});

	it('deselects rows with errors and jumps to them', async () => {
		const wizard = setup([
			{ name: 'A', countryAlpha2Code: 'DE' },
			{ name: 'B', countryAlpha2Code: 'XX' }
		]);
		expect(screen.getByText(/1 ausgewählte Zeile hat Fehler/)).toBeInTheDocument();
		await fireEvent.click(screen.getByRole('button', { name: /Zeile 2 · Ländercode/ }));
		await fireEvent.click(screen.getByRole('button', { name: 'Fehlerhafte Zeilen abwählen' }));
		expect(wizard.selectedIndices).toEqual([0]);
		await fireEvent.click(screen.getByRole('button', { name: /Weiter zur Gestaltung/ }));
		expect(wizard.step).toBe('design');
	});

	it('edits, adds, duplicates and deletes rows (with undo)', async () => {
		vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
		const wizard = setup([
			{ name: 'Max', countryAlpha2Code: 'DE', mediaConsentStatus: 'JA' as never }
		]);
		expect(screen.getByLabelText('Medienfreigabe, Zeile 1')).toHaveValue('JA');
		await fireEvent.change(screen.getByLabelText('Medienfreigabe, Zeile 1'), {
			target: { value: 'NOT_ALLOWED' }
		});
		expect(wizard.rows[0].data.mediaConsentStatus).toBe('NOT_ALLOWED');

		await fireEvent.click(screen.getByRole('button', { name: 'Zeile 1 im Formular bearbeiten' }));
		const dialog = within(screen.getByRole('dialog'));
		await fireEvent.input(dialog.getByPlaceholderText('z.B. sie/ihr'), { target: { value: 'er' } });
		await fireEvent.click(dialog.getByRole('button', { name: /Speichern/ }));
		expect(wizard.rows[0].data.pronouns).toBe('er');

		await fireEvent.click(screen.getByRole('button', { name: 'Zeile 1 duplizieren' }));
		expect(nameInputs()).toHaveLength(2);
		await fireEvent.click(screen.getByRole('button', { name: 'Zeile 2 löschen' }));
		expect(nameInputs()).toHaveLength(1);
		await fireEvent.click(screen.getByRole('button', { name: 'Rückgängig' }));
		expect(nameInputs()).toHaveLength(2);
		await fireEvent.click(screen.getByRole('button', { name: 'Zeile 2 löschen' }));
		vi.advanceTimersByTime(7000);
		await Promise.resolve();
		expect(screen.queryByRole('button', { name: 'Rückgängig' })).not.toBeInTheDocument();

		await fireEvent.click(screen.getByRole('button', { name: /Zeile hinzufügen/ }));
		await fireEvent.input(screen.getByPlaceholderText('Max Mustermann'), {
			target: { value: 'Neu' }
		});
		await fireEvent.click(
			within(screen.getByRole('dialog')).getByRole('button', { name: 'Schließen' })
		);
		expect(nameInputs()).toHaveLength(1);
	});

	it('exports the corrected data and pages through large datasets', async () => {
		const createObjectURL = vi.fn(() => 'blob:csv');
		Object.assign(URL, { createObjectURL, revokeObjectURL: vi.fn() });
		const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
		setup(Array.from({ length: 120 }, (_, i) => ({ name: `P${i}`, countryAlpha2Code: 'DE' })));
		await fireEvent.click(screen.getByRole('button', { name: /Als CSV speichern/ }));
		expect(click).toHaveBeenCalled();
		expect(await (createObjectURL.mock.calls[0] as unknown as [Blob])[0].text()).toContain('P119');

		expect(nameInputs()).toHaveLength(50);
		expect(screen.getByText('Seite 1 / 3')).toBeInTheDocument();
		await fireEvent.click(screen.getByRole('button', { name: 'Nächste Seite' }));
		expect(screen.getByLabelText('Name, Zeile 51')).toBeInTheDocument();
		await fireEvent.click(screen.getByRole('button', { name: 'Vorherige Seite' }));
		expect(screen.getByLabelText('Name, Zeile 1')).toBeInTheDocument();
		click.mockRestore();
	});

	it('needs at least one selected row', async () => {
		const wizard = setup([{ name: 'A', countryAlpha2Code: 'DE' }]);
		wizard.rows[0].selected = false;
		expect(await screen.findByText('Wähle mindestens eine Zeile aus.')).toBeInTheDocument();
	});
});
