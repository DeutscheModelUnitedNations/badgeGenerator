import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/svelte';
import DropZone from './DropZone.svelte';

const fetchMock = vi.fn();
vi.stubGlobal('fetch', fetchMock);

beforeEach(() => vi.useFakeTimers({ shouldAdvanceTime: true }));
afterEach(() => {
	fetchMock.mockReset();
	vi.useRealTimers();
});

const file = (name: string, type = 'image/png') => new File(['x'], name, { type });
const fileInput = (container: HTMLElement) =>
	container.querySelector('input[type=file]') as HTMLInputElement;

function selectFiles(input: HTMLInputElement, files: File[]) {
	Object.defineProperty(input, 'files', { value: files, configurable: true });
	return fireEvent.change(input);
}

describe('DropZone', () => {
	it('uploads selected files and reports the stored images', async () => {
		const stored = { title: 'a', extension: 'png', url: '/api/img/a' };
		fetchMock
			.mockResolvedValueOnce(new Response(JSON.stringify(stored)))
			.mockResolvedValueOnce(new Response('', { status: 500 }))
			.mockRejectedValueOnce(new Error('offline'));
		const onUpload = vi.fn();
		const { container } = render(DropZone, { onUpload });

		await selectFiles(fileInput(container), [
			file('a.png'),
			file('b.gif', 'image/gif'),
			file('c.jpg'),
			file('d.svg')
		]);
		await waitFor(() => expect(onUpload).toHaveBeenCalledWith([stored]));
		expect(fetchMock).toHaveBeenCalledTimes(3);
		expect(fetchMock.mock.calls[0][1].headers.get('X-Image-Title')).toBe('a');
		expect(screen.getAllByText('Fehler')).toHaveLength(3);
		expect(screen.getByText('Fertig')).toBeInTheDocument();

		await vi.advanceTimersByTimeAsync(1500);
		expect(screen.getByText('Bilder hierher ziehen oder klicken')).toBeInTheDocument();
	});

	it('uses the custom title for a single dropped file', async () => {
		fetchMock.mockResolvedValueOnce(new Response(JSON.stringify({ title: 'Mein Logo' })));
		const onUpload = vi.fn();
		const { container } = render(DropZone, { onUpload });
		await fireEvent.input(screen.getByPlaceholderText(/Bildname/), {
			target: { value: 'Mein Logo' }
		});

		const zone = container.querySelector('[role=button]') as HTMLElement;
		await fireEvent.dragEnter(zone);
		expect(screen.getByText('Dateien hier ablegen')).toBeInTheDocument();
		await fireEvent.dragOver(zone);
		await fireEvent.dragLeave(zone);
		expect(screen.getByText('Bilder hierher ziehen oder klicken')).toBeInTheDocument();
		await fireEvent.drop(zone, { dataTransfer: { files: [file('x.png')] } });

		await waitFor(() => expect(onUpload).toHaveBeenCalled());
		expect(fetchMock.mock.calls[0][1].headers.get('X-Image-Title')).toBe('Mein Logo');
		expect(screen.getByPlaceholderText(/Bildname/)).toHaveValue('');
	});

	it('ignores empty selections and failed-only uploads', async () => {
		const onUpload = vi.fn();
		const { container } = render(DropZone, { onUpload });
		await selectFiles(fileInput(container), []);
		const zone = container.querySelector('[role=button]') as HTMLElement;
		await fireEvent.drop(zone, { dataTransfer: { files: [] } });
		expect(fetchMock).not.toHaveBeenCalled();

		await selectFiles(fileInput(container), [file('a.txt', 'text/plain')]);
		await vi.advanceTimersByTimeAsync(0);
		expect(onUpload).not.toHaveBeenCalled();
	});

	it('opens the file dialog on click and Enter', async () => {
		const { container } = render(DropZone, {});
		const click = vi.spyOn(fileInput(container), 'click').mockImplementation(() => {});
		const zone = container.querySelector('[role=button]') as HTMLElement;
		await fireEvent.click(zone);
		await fireEvent.keyDown(zone, { key: 'Enter' });
		await fireEvent.keyDown(zone, { key: 'a' });
		expect(click).toHaveBeenCalledTimes(2);
	});
});
