import { afterEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/svelte';
import Start from './Start.svelte';

const fetchMock = vi.fn();
vi.stubGlobal('fetch', fetchMock);
afterEach(() => fetchMock.mockReset());

const tab = (name: string) => screen.getByRole('tab', { name });
const submit = () => screen.getByRole('button', { name: /Schild erstellen/ });
const type = (placeholder: string, value: string) =>
	fireEvent.input(screen.getByPlaceholderText(placeholder), { target: { value } });

describe('Start: file upload', () => {
	it('parses an uploaded CSV file', async () => {
		const setFileData = vi.fn();
		const { container } = render(Start, { setFileData });
		const input = container.querySelector('input[accept=".xlsx,.csv"]') as HTMLInputElement;
		const file = new File(['name,countryAlpha2Code\nMax,DE\n'], 'daten.csv', { type: 'text/csv' });
		Object.defineProperty(input, 'files', { value: [file], configurable: true });
		await fireEvent.change(input);
		await waitFor(() =>
			expect(setFileData).toHaveBeenCalledWith([{ name: 'Max', countryAlpha2Code: 'DE' }])
		);
	});

	it('ignores an empty file selection', async () => {
		const setFileData = vi.fn();
		const { container } = render(Start, { setFileData });
		const input = container.querySelector('input[accept=".xlsx,.csv"]') as HTMLInputElement;
		Object.defineProperty(input, 'files', { value: [], configurable: true });
		await fireEvent.change(input);
		expect(setFileData).not.toHaveBeenCalled();
	});

	it('downloads a CSV template with the chosen columns', async () => {
		render(Start, { setFileData: vi.fn() });
		const createObjectURL = vi.fn().mockReturnValue('blob:x');
		const revokeObjectURL = vi.fn();
		Object.assign(URL, { createObjectURL, revokeObjectURL });
		const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
		const download = screen.getByRole('button', { name: /Vorlage herunterladen/ });

		await fireEvent.click(screen.getByLabelText(/^Pronomen/));
		await fireEvent.click(screen.getByLabelText(/^Name/));
		await fireEvent.click(download);
		const blob: Blob = createObjectURL.mock.calls[0][0];
		expect(await blob.text()).toBe('committee,countryAlpha2Code,pronouns\n,,\n');
		expect(click).toHaveBeenCalled();
		expect(revokeObjectURL).toHaveBeenCalledWith('blob:x');

		for (const label of [/^Ausschuss/, /^Ländercode/, /^Pronomen/]) {
			await fireEvent.click(screen.getByLabelText(label));
		}
		expect(download).toBeDisabled();
		click.mockRestore();
	});
});

describe('Start: single entry', () => {
	it('creates an entry for a picked country, keeping values across tabs', async () => {
		const setFileData = vi.fn();
		render(Start, { setFileData });
		await fireEvent.click(tab('Einzeleingabe'));
		expect(submit()).toBeDisabled();

		await type('Max Mustermann', 'Max');
		expect(screen.getByText('Ausschuss')).toBeInTheDocument();
		await fireEvent.click(screen.getByRole('button', { name: /Suchen/ }));
		const dialog = within(screen.getByRole('dialog'));
		await fireEvent.input(dialog.getByPlaceholderText('Land suchen...'), {
			target: { value: 'deutschl' }
		});
		await fireEvent.click(dialog.getByRole('button', { name: /Deutschland/ }));
		expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
		expect(screen.getByPlaceholderText('Land auswählen...')).toHaveValue('Deutschland');

		await fireEvent.click(tab('Datei-Upload'));
		await fireEvent.click(tab('Einzeleingabe'));
		expect(screen.getByPlaceholderText('Max Mustermann')).toHaveValue('Max');

		await type('Anzeigename überschreiben (optional)', 'Germany');
		await type('z.B. Generalversammlung', 'GV');
		await type('z.B. sie/ihr', 'er');
		await type('z.B. 12345', '42');
		await fireEvent.change(screen.getByRole('combobox'), { target: { value: 'NOT_ALLOWED' } });
		await fireEvent.click(submit());
		expect(setFileData).toHaveBeenCalledWith([
			{
				name: 'Max',
				countryName: 'Germany',
				countryAlpha2Code: 'DE',
				alternativeImage: undefined,
				committee: 'GV',
				pronouns: 'er',
				id: '42',
				mediaConsentStatus: 'NOT_ALLOWED'
			}
		]);
	});

	it('creates an entry with an alternative image', async () => {
		fetchMock.mockResolvedValueOnce(
			new Response(JSON.stringify([{ title: 'logo', extension: 'png', url: '/api/img/logo' }]))
		);
		const setFileData = vi.fn();
		render(Start, { setFileData });
		await fireEvent.click(tab('Einzeleingabe'));
		await type('z.B. Generalversammlung', 'Presse');
		await fireEvent.click(tab('Bild'));
		await type('Anzeigename (z.B. Vereinte Nationen)', 'Presseteam');

		await fireEvent.click(screen.getByRole('button', { name: /Suchen/ }));
		await fireEvent.click(await screen.findByRole('button', { name: /logo/ }));
		expect(screen.getByPlaceholderText('Bild auswählen...')).toHaveValue('logo');
		await fireEvent.click(submit());
		expect(setFileData).toHaveBeenCalledWith([
			expect.objectContaining({
				name: undefined,
				committee: 'Presse',
				countryName: 'Presseteam',
				alternativeImage: 'logo',
				countryAlpha2Code: undefined
			})
		]);
	});

	it('closes the pickers without selecting', async () => {
		fetchMock.mockResolvedValueOnce(new Response('[]'));
		render(Start, { setFileData: vi.fn() });
		await fireEvent.click(tab('Einzeleingabe'));
		await fireEvent.click(screen.getByRole('button', { name: /Suchen/ }));
		await fireEvent.click(screen.getByRole('button', { name: 'Schließen' }));
		await fireEvent.click(tab('Bild'));
		await fireEvent.click(screen.getByRole('button', { name: /Suchen/ }));
		await fireEvent.keyDown(window, { key: 'Escape' });
		expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
	});

	it('does not submit an incomplete form', async () => {
		const setFileData = vi.fn();
		const { container } = render(Start, { setFileData });
		await fireEvent.click(tab('Einzeleingabe'));
		await fireEvent.submit(container.querySelector('form')!);
		expect(setFileData).not.toHaveBeenCalled();
	});

	it('prefills the form from session parameters', async () => {
		render(Start, {
			setFileData: vi.fn(),
			hasUrlParams: true,
			initialParams: { name: 'Erika', countryAlpha2Code: 'fr', mediaConsentStatus: 'ALLOWED_ALL' }
		});
		await waitFor(() => expect(screen.getByPlaceholderText('Max Mustermann')).toHaveValue('Erika'));
		expect(tab('Einzeleingabe')).toHaveClass('tab-active');
		expect(screen.getByPlaceholderText('Land auswählen...')).toHaveValue('Frankreich');
		expect(screen.getByRole('combobox')).toHaveValue('ALLOWED_ALL');
	});
});
