import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/svelte';
import ImageEditor from './ImageEditor.svelte';

const image = { title: 'logo', extension: 'png', url: '/api/img/logo' };

function setup() {
	const onSave = vi.fn().mockResolvedValue(undefined);
	const onCancel = vi.fn();
	const result = render(ImageEditor, { image, onSave, onCancel });
	const img = screen.getByAltText('logo');
	const zoom = result.container.querySelector('input[type=range]') as HTMLInputElement;
	return { onSave, onCancel, img, zoom };
}

describe('ImageEditor', () => {
	it('pans a zoomed image by dragging and saves the settings', async () => {
		const { onSave, img, zoom } = setup();
		expect(img.getAttribute('src')).toMatch(/^\/api\/img\/logo\?editor=\d+$/);

		await fireEvent.mouseDown(img, { clientX: 0, clientY: 0 });
		await fireEvent.mouseMove(window, { clientX: 50, clientY: 50 });
		await fireEvent.mouseUp(window);

		await fireEvent.input(zoom, { target: { value: '2' } });
		expect(screen.getByText('Zoom: 200%')).toBeInTheDocument();
		expect(screen.getByText('Bild wird beschnitten (ziehen zum Verschieben)')).toBeInTheDocument();
		expect(screen.getByText('Zum Verschieben ziehen')).toBeInTheDocument();

		await fireEvent.mouseDown(img, { clientX: 100, clientY: 100 });
		await fireEvent.mouseMove(window, { clientX: 60, clientY: 80 });
		await fireEvent.mouseUp(window);
		await fireEvent.mouseMove(window, { clientX: 0, clientY: 0 });

		await fireEvent.click(screen.getByTitle('#000000'));
		await fireEvent.click(screen.getByRole('button', { name: /Speichern/ }));
		expect(onSave).toHaveBeenCalledWith({
			fitMode: 'cover',
			zoom: 2,
			offsetX: 10,
			offsetY: 5,
			backgroundColor: '#000000'
		});
	});

	it('uses contain mode below 100% and resets', async () => {
		const { onSave, img, zoom } = setup();
		await fireEvent.input(zoom, { target: { value: '0.5' } });
		expect(screen.getByText('Bild wird mit Rand dargestellt')).toBeInTheDocument();
		expect(img.style.transform).toBe('scale(0.5)');
		await fireEvent.click(screen.getByRole('button', { name: /Zurücksetzen/ }));
		await fireEvent.click(screen.getByRole('button', { name: /Speichern/ }));
		expect(onSave).toHaveBeenCalledWith(
			expect.objectContaining({ fitMode: 'cover', zoom: 1, backgroundColor: '#ffffff' })
		);
	});

	it('shows save errors and cancels on Escape', async () => {
		const { onSave, onCancel } = setup();
		vi.spyOn(console, 'error').mockImplementation(() => {});
		onSave.mockRejectedValueOnce('nope');
		await fireEvent.click(screen.getByRole('button', { name: /Speichern/ }));
		expect(await screen.findByText('Speichern fehlgeschlagen')).toBeInTheDocument();
		await fireEvent.keyDown(window, { key: 'x' });
		await fireEvent.keyDown(window, { key: 'Escape' });
		expect(onCancel).toHaveBeenCalledTimes(1);
	});
});
