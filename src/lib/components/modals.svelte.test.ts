import { afterEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/svelte';
import CountrySelectModal from './CountrySelectModal.svelte';
import ImageSelectModal from './ImageSelectModal.svelte';
import RenameModal from './RenameModal.svelte';
import DeleteConfirmModal from './DeleteConfirmModal.svelte';

const image = { title: 'logo', extension: 'png', url: '/api/img/logo', fileSize: 10 };
const fetchMock = vi.fn();
vi.stubGlobal('fetch', fetchMock);
afterEach(() => fetchMock.mockReset());

describe('Modal (via DeleteConfirmModal)', () => {
	it('closes on Escape and on a backdrop click, but not on a panel click', async () => {
		const onClose = vi.fn();
		const onConfirm = vi.fn();
		render(DeleteConfirmModal, { image, onClose, onConfirm });
		expect(screen.getByText('"logo"')).toBeInTheDocument();

		await fireEvent.click(screen.getByText('Bild löschen?'));
		expect(onClose).not.toHaveBeenCalled();
		await fireEvent.click(screen.getByRole('dialog'));
		expect(onClose).toHaveBeenCalledTimes(1);
		await fireEvent.keyDown(window, { key: 'Enter' });
		expect(onClose).toHaveBeenCalledTimes(1);
		await fireEvent.keyDown(window, { key: 'Escape' });
		expect(onClose).toHaveBeenCalledTimes(2);

		await fireEvent.click(screen.getByRole('button', { name: 'Löschen' }));
		expect(onConfirm).toHaveBeenCalled();
		await fireEvent.click(screen.getByRole('button', { name: 'Abbrechen' }));
		expect(onClose).toHaveBeenCalledTimes(3);
	});
});

describe('CountrySelectModal', () => {
	it('filters countries and selects one', async () => {
		const onSelect = vi.fn();
		const onClose = vi.fn();
		render(CountrySelectModal, { onSelect, onClose });
		const search = screen.getByPlaceholderText('Land suchen...');

		await fireEvent.input(search, { target: { value: 'zzzz' } });
		expect(screen.getByText('Keine Länder gefunden.')).toBeInTheDocument();

		await fireEvent.input(search, { target: { value: 'deutschl' } });
		await fireEvent.click(screen.getByRole('button', { name: /Deutschland/ }));
		expect(onSelect).toHaveBeenCalledWith('DE', 'Deutschland');
		expect(screen.getByAltText('Deutschland')).toHaveAttribute('src', '/flags/de.png');

		await fireEvent.click(screen.getByRole('button', { name: 'Schließen' }));
		expect(onClose).toHaveBeenCalled();
	});
});

describe('ImageSelectModal', () => {
	it('lists, filters and selects images', async () => {
		fetchMock.mockResolvedValueOnce(
			new Response(JSON.stringify([image, { ...image, title: 'other' }]))
		);
		const onSelect = vi.fn();
		render(ImageSelectModal, { onSelect, onClose: vi.fn() });
		await screen.findByAltText('logo');
		expect(screen.getByAltText('logo')).toHaveAttribute('src', '/api/img/logo?preview');

		const search = screen.getByPlaceholderText('Bild suchen...');
		await fireEvent.input(search, { target: { value: 'zzz' } });
		expect(screen.getByText('Keine Bilder gefunden.')).toBeInTheDocument();
		await fireEvent.input(search, { target: { value: 'OTH' } });
		await fireEvent.click(screen.getByRole('button', { name: /other/ }));
		expect(onSelect).toHaveBeenCalledWith('other');
	});

	it('tells when there are no images', async () => {
		fetchMock.mockResolvedValueOnce(new Response('[]'));
		render(ImageSelectModal, { onSelect: vi.fn(), onClose: vi.fn() });
		expect(await screen.findByText('Keine Bilder vorhanden.')).toBeInTheDocument();
		expect(screen.getByText('Lade Bilder in der Bilderliste hoch.')).toBeInTheDocument();
	});

	it('shows load errors', async () => {
		fetchMock.mockResolvedValueOnce(new Response('', { status: 500 }));
		render(ImageSelectModal, { onSelect: vi.fn(), onClose: vi.fn() });
		expect(await screen.findByText('Fehler beim Laden der Bilder')).toBeInTheDocument();
	});
});

describe('RenameModal', () => {
	const setup = (onRename = vi.fn().mockResolvedValue(undefined)) => {
		const onClose = vi.fn();
		render(RenameModal, { image, onClose, onRename });
		const input = screen.getByLabelText('Neuer Name');
		const save = screen.getByRole('button', { name: 'Speichern' });
		return { onClose, onRename, input, save };
	};

	it('renders nothing without an image', () => {
		render(RenameModal, { image: null, onClose: vi.fn(), onRename: vi.fn() });
		expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
	});

	it('prefills the current title and rejects an empty one', async () => {
		const { input, save, onRename } = setup();
		expect(input).toHaveValue('logo');
		await fireEvent.input(input, { target: { value: '  ' } });
		await fireEvent.click(save);
		expect(screen.getByText('Der Titel darf nicht leer sein')).toBeInTheDocument();
		expect(onRename).not.toHaveBeenCalled();
	});

	it('just closes when the title is unchanged', async () => {
		const { save, onClose, onRename } = setup();
		await fireEvent.click(save);
		expect(onClose).toHaveBeenCalled();
		expect(onRename).not.toHaveBeenCalled();
	});

	it('renames with the trimmed title and closes', async () => {
		const { input, save, onClose, onRename } = setup();
		await fireEvent.input(input, { target: { value: ' neu ' } });
		await fireEvent.click(save);
		expect(onRename).toHaveBeenCalledWith('logo', 'neu');
		await waitFor(() => expect(onClose).toHaveBeenCalled());
	});

	it('shows rename errors', async () => {
		const { input, save, onClose } = setup(vi.fn().mockRejectedValue(new Error('Name vergeben')));
		await fireEvent.input(input, { target: { value: 'neu' } });
		await fireEvent.click(save);
		expect(await screen.findByText('Name vergeben')).toBeInTheDocument();
		expect(onClose).not.toHaveBeenCalled();
		expect(input).not.toBeDisabled();
	});
});
