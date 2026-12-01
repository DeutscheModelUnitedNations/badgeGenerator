import { afterEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/svelte';
import ImageGrid from './ImageGrid.svelte';
import ImageTable from './ImageTable.svelte';
import ImagePreviewModal from './ImagePreviewModal.svelte';
import Toast from './Toast.svelte';

const image = {
	title: 'logo',
	extension: 'png',
	url: '/api/img/logo',
	fileSize: 2048,
	width: 1200,
	height: 900,
	createdAt: '2024-03-05T10:20:00'
};
const bare = { title: 'bare', extension: 'jpg', url: '/api/img/bare' };

const fetchMock = vi.fn();
vi.stubGlobal('fetch', fetchMock);
afterEach(() => fetchMock.mockReset());

function actions() {
	return { onPreview: vi.fn(), onRename: vi.fn(), onDelete: vi.fn(), onCopy: vi.fn() };
}

describe.each([
	['ImageGrid', ImageGrid],
	['ImageTable', ImageTable]
] as const)('%s', (_name, Component) => {
	it('shows an empty state', () => {
		render(Component, { images: [] });
		expect(screen.getByText('Keine Bilder gefunden')).toBeInTheDocument();
	});

	it('shows image details and forwards actions', async () => {
		const a = actions();
		render(Component, { images: [image, bare], ...a });
		expect(screen.getAllByAltText('logo')[0]).toHaveAttribute(
			'src',
			'/api/img/logo?preview&v=2048'
		);
		expect(screen.getByText('2.0 KB')).toBeInTheDocument();
		expect(screen.getByText('05.03.2024')).toBeInTheDocument();

		await fireEvent.click(screen.getAllByAltText('logo')[0]);
		expect(a.onPreview).toHaveBeenCalledWith(image);

		const click = async (label: RegExp) =>
			fireEvent.click(screen.getAllByRole('button', { name: label })[0]);
		await click(/Kopieren|Titel kopieren/);
		expect(a.onCopy).toHaveBeenCalledWith('logo');
		await click(/Umbenennen/);
		expect(a.onRename).toHaveBeenCalledWith(image);
		await click(/Löschen/);
		expect(a.onDelete).toHaveBeenCalledWith(image);

		const anchorClick = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
		await click(/Download|Herunterladen/);
		expect(anchorClick).toHaveBeenCalled();
		anchorClick.mockRestore();
	});
});

describe('ImagePreviewModal', () => {
	it('renders nothing without an image', () => {
		render(ImagePreviewModal, { image: null, onClose: vi.fn() });
		expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
	});

	it('shows the details of an image', async () => {
		const onClose = vi.fn();
		render(ImagePreviewModal, { image, onClose });
		expect(screen.getByText('1200 x 900 px')).toBeInTheDocument();
		expect(screen.getByText('2.0 KB')).toBeInTheDocument();
		expect(screen.getByText('05.03.2024, 10:20')).toBeInTheDocument();
		expect(screen.getByRole('link', { name: /Herunterladen/ })).toHaveAttribute(
			'download',
			'logo.png'
		);
		await fireEvent.click(screen.getByRole('button', { name: 'Close' }));
		expect(onClose).toHaveBeenCalled();
	});

	it('hides missing details', () => {
		render(ImagePreviewModal, { image: bare, onClose: vi.fn() });
		expect(screen.getByText('Dateiformat')).toBeInTheDocument();
		expect(screen.queryByText('Abmessungen')).not.toBeInTheDocument();
		expect(screen.queryByText('Dateigröße')).not.toBeInTheDocument();
		expect(screen.queryByText('Hochgeladen am')).not.toBeInTheDocument();
	});

	it('edits an image and reports the update', async () => {
		const updated = { ...image, fileSize: 999 };
		fetchMock.mockResolvedValueOnce(new Response(JSON.stringify(updated)));
		const onEdit = vi.fn();
		render(ImagePreviewModal, { image, onClose: vi.fn(), onEdit });

		await fireEvent.click(screen.getByRole('button', { name: /Bearbeiten/ }));
		expect(screen.getByText('Bild bearbeiten')).toBeInTheDocument();
		await fireEvent.click(screen.getByRole('button', { name: /Speichern/ }));
		await waitFor(() => expect(onEdit).toHaveBeenCalledWith(updated));
		expect(fetchMock.mock.calls[0][0]).toBe('/api/img/logo');
		expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toMatchObject({
			fitMode: 'cover',
			zoom: 1
		});
		expect(screen.getByText('Dateiformat')).toBeInTheDocument();
	});

	it('shows edit errors and can cancel editing', async () => {
		fetchMock.mockResolvedValueOnce(new Response('Zu groß', { status: 400 }));
		vi.spyOn(console, 'error').mockImplementation(() => {});
		render(ImagePreviewModal, { image, onClose: vi.fn() });
		await fireEvent.click(screen.getByRole('button', { name: /Bearbeiten/ }));
		await fireEvent.click(screen.getByRole('button', { name: /Speichern/ }));
		expect(await screen.findByText('Zu groß')).toBeInTheDocument();
		await fireEvent.click(screen.getByRole('button', { name: /Abbrechen/ }));
		expect(screen.getByText('Dateiformat')).toBeInTheDocument();
	});
});

describe('Toast', () => {
	it('renders only with a message', () => {
		const { rerender } = render(Toast, { message: '', type: 'success' });
		expect(screen.queryByText('Hallo')).not.toBeInTheDocument();
		rerender({ message: 'Hallo', type: 'error' });
		expect(screen.getByText('Hallo').parentElement).toHaveClass('alert-error');
		rerender({ message: 'Hallo', type: 'success' });
		expect(screen.getByText('Hallo').parentElement).toHaveClass('alert-success');
	});
});
