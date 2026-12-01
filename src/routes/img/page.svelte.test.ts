import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/svelte';

const { goto, invalidateAll } = vi.hoisted(() => ({
	goto: vi.fn(),
	invalidateAll: vi.fn().mockResolvedValue(undefined)
}));
vi.mock('$app/navigation', () => ({ goto, invalidateAll }));

import Page from './+page.svelte';

const images = [
	{ title: 'alpha', extension: 'png', url: '/api/img/alpha', fileSize: 1 },
	{ title: 'beta', extension: 'jpg', url: '/api/img/beta', fileSize: 2 }
];
const fetchMock = vi.fn();
vi.stubGlobal('fetch', fetchMock);

function renderPage() {
	return render(Page, { data: { images, sort: 'title', order: 'asc' } as never });
}

beforeEach(() => {
	vi.useFakeTimers({ shouldAdvanceTime: true });
	localStorage.clear();
});
afterEach(() => {
	fetchMock.mockReset();
	goto.mockReset();
	vi.useRealTimers();
});

describe('image list page', () => {
	it('searches and switches views (remembering the choice)', async () => {
		renderPage();
		await fireEvent.input(screen.getByPlaceholderText('Bilder suchen...'), {
			target: { value: 'alp' }
		});
		expect(screen.getByText('1 von 2 Bildern')).toBeInTheDocument();
		expect(screen.queryByAltText('beta')).not.toBeInTheDocument();

		await fireEvent.click(screen.getByTitle('Listenansicht'));
		expect(screen.getByRole('table')).toBeInTheDocument();
		expect(localStorage.getItem('imageViewMode')).toBe('table');
		await fireEvent.click(screen.getByTitle('Rasteransicht'));
		expect(screen.queryByRole('table')).not.toBeInTheDocument();
	});

	it('restores the saved view mode', async () => {
		localStorage.setItem('imageViewMode', 'table');
		renderPage();
		await waitFor(() => expect(screen.getByRole('table')).toBeInTheDocument());
	});

	it('sorts via the URL', async () => {
		renderPage();
		expect(screen.getByRole('button', { name: 'Name ↑' })).toHaveClass('active');
		await fireEvent.click(screen.getByRole('button', { name: 'Name ↑' }));
		expect(goto).toHaveBeenLastCalledWith('?sort=title&order=desc', { replaceState: true });
		expect(screen.getByRole('button', { name: 'Name ↓' })).toBeInTheDocument();
		await fireEvent.click(screen.getByRole('button', { name: 'Datum' }));
		expect(goto).toHaveBeenLastCalledWith('?sort=createdAt&order=asc', { replaceState: true });
	});

	it('copies titles to the clipboard', async () => {
		const writeText = vi.fn().mockResolvedValueOnce(undefined).mockRejectedValueOnce(new Error());
		Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
		renderPage();
		await fireEvent.click(screen.getAllByRole('button', { name: /Kopieren/ })[0]);
		expect(await screen.findByText('"alpha" kopiert')).toBeInTheDocument();
		await fireEvent.click(screen.getAllByRole('button', { name: /Kopieren/ })[0]);
		expect(await screen.findByText('Kopieren fehlgeschlagen')).toBeInTheDocument();
		await vi.advanceTimersByTimeAsync(3000);
		expect(screen.queryByText('Kopieren fehlgeschlagen')).not.toBeInTheDocument();
	});

	it('deletes after confirmation', async () => {
		fetchMock
			.mockResolvedValueOnce(new Response(''))
			.mockResolvedValueOnce(new Response('', { status: 500 }));
		renderPage();
		await fireEvent.click(screen.getAllByRole('button', { name: /Löschen/ })[0]);
		expect(screen.getByText('Bild löschen?')).toBeInTheDocument();
		const dialog = () => within(screen.getByRole('dialog'));
		await fireEvent.click(dialog().getByRole('button', { name: 'Abbrechen' }));
		expect(screen.queryByText('Bild löschen?')).not.toBeInTheDocument();

		await fireEvent.click(screen.getAllByRole('button', { name: /Löschen/ })[0]);
		await fireEvent.click(dialog().getByRole('button', { name: 'Löschen' }));
		expect(await screen.findByText('"alpha" wurde gelöscht')).toBeInTheDocument();
		expect(fetchMock).toHaveBeenCalledWith('/api/img/alpha', { method: 'DELETE' });
		expect(invalidateAll).toHaveBeenCalled();

		await fireEvent.click(screen.getAllByRole('button', { name: /Löschen/ })[0]);
		await fireEvent.click(dialog().getByRole('button', { name: 'Löschen' }));
		expect(await screen.findByText('Löschen fehlgeschlagen')).toBeInTheDocument();
	});

	it('renames an image', async () => {
		fetchMock.mockResolvedValueOnce(new Response(''));
		renderPage();
		await fireEvent.click(screen.getAllByRole('button', { name: /Umbenennen/ })[0]);
		await fireEvent.input(screen.getByLabelText('Neuer Name'), { target: { value: 'gamma' } });
		await fireEvent.click(screen.getByRole('button', { name: /Speichern/ }));
		expect(await screen.findByText('Bild wurde zu "gamma" umbenannt')).toBeInTheDocument();
		expect(screen.queryByText('Bild umbenennen')).not.toBeInTheDocument();
	});

	it('previews and edits an image', async () => {
		fetchMock.mockResolvedValueOnce(new Response(JSON.stringify({ ...images[0], fileSize: 5 })));
		renderPage();
		await fireEvent.click(screen.getByRole('button', { name: 'Vorschau für alpha' }));
		await fireEvent.click(screen.getByRole('button', { name: /Bearbeiten/ }));
		await fireEvent.click(screen.getByRole('button', { name: /Speichern/ }));
		expect(await screen.findByText('"alpha" wurde bearbeitet')).toBeInTheDocument();
		await fireEvent.click(screen.getByRole('button', { name: 'Close' }));
		expect(screen.queryByText('Dateiformat')).not.toBeInTheDocument();
	});

	it('reports uploads', async () => {
		fetchMock
			.mockResolvedValueOnce(new Response(JSON.stringify({ title: 'neu' })))
			.mockResolvedValueOnce(new Response(JSON.stringify({ title: 'a' })))
			.mockResolvedValueOnce(new Response(JSON.stringify({ title: 'b' })));
		const { container } = renderPage();
		const input = container.querySelector('input[type=file]') as HTMLInputElement;
		const upload = (names: string[]) => {
			Object.defineProperty(input, 'files', {
				value: names.map((n) => new File(['x'], n, { type: 'image/png' })),
				configurable: true
			});
			return fireEvent.change(input);
		};
		await upload(['neu.png']);
		expect(await screen.findByText('"neu" wurde hochgeladen')).toBeInTheDocument();
		await upload(['a.png', 'b.png']);
		expect(await screen.findByText('2 Bilder wurden hochgeladen')).toBeInTheDocument();
	});
});
