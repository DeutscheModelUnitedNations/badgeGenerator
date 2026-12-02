<script lang="ts">
	import type { ImageListItem, ImageEditSettings } from '$lib/types';
	import ImageEditorControls from './ImageEditorControls.svelte';

	interface Props {
		image: ImageListItem;
		onSave: (settings: ImageEditSettings) => Promise<void>;
		onCancel: () => void;
	}

	let { image, onSave, onCancel }: Props = $props();

	// Edit settings state
	let zoom = $state(1.0);
	let offsetX = $state(0);
	let offsetY = $state(0);
	let backgroundColor = $state('#ffffff');

	// UI state
	let isSaving = $state(false);
	let errorMessage = $state('');
	let isDragging = $state(false);
	let dragStartX = $state(0);
	let dragStartY = $state(0);
	let dragStartOffsetX = $state(0);
	let dragStartOffsetY = $state(0);

	// Preview container ref
	let previewContainer: HTMLDivElement;

	// Add cache-busting to image URL
	let imageUrl = $derived(
		image.url.includes('?') ? `${image.url}&editor=1` : `${image.url}?editor=${Date.now()}`
	);

	// Can only pan when zoomed in (zoom > 1)
	let canPan = $derived(zoom > 1);

	// Compute preview styles based on settings
	let previewStyle = $derived(() => {
		if (zoom < 1) {
			// Zoom < 100%: Show image smaller with padding
			const scale = zoom;
			return {
				objectFit: 'contain' as const,
				objectPosition: 'center',
				transform: `scale(${scale})`,
				width: '100%',
				height: '100%'
			};
		} else {
			// Zoom >= 100%: Cover mode with crop/pan
			const scale = zoom;
			const translateX = -offsetX * 0.5; // Map percentage to translate
			const translateY = -offsetY * 0.5;
			return {
				objectFit: 'cover' as const,
				objectPosition: 'center',
				transform: `scale(${scale}) translate(${translateX}%, ${translateY}%)`,
				width: '100%',
				height: '100%'
			};
		}
	});

	function handleReset() {
		zoom = 1.0;
		offsetX = 0;
		offsetY = 0;
		backgroundColor = '#ffffff';
	}

	async function handleSave() {
		isSaving = true;
		errorMessage = '';
		try {
			await onSave({
				fitMode: zoom < 1 ? 'contain' : 'cover', // Determined by zoom level
				zoom,
				offsetX,
				offsetY,
				backgroundColor
			});
		} catch (err) {
			errorMessage = err instanceof Error ? err.message : 'Speichern fehlgeschlagen';
			console.error('Save error:', err);
		} finally {
			isSaving = false;
		}
	}

	function handleMouseDown(e: MouseEvent) {
		if (!canPan) return;
		isDragging = true;
		dragStartX = e.clientX;
		dragStartY = e.clientY;
		dragStartOffsetX = offsetX;
		dragStartOffsetY = offsetY;
		e.preventDefault();
	}

	function handleMouseMove(e: MouseEvent) {
		if (!isDragging || !canPan) return;

		const deltaX = e.clientX - dragStartX;
		const deltaY = e.clientY - dragStartY;

		// Sensitivity factor - adjust based on container size and zoom
		const sensitivity = 0.5 / zoom;

		// Update offsets (inverted because dragging moves the viewport, not the image)
		offsetX = Math.max(-100, Math.min(100, dragStartOffsetX - deltaX * sensitivity));
		offsetY = Math.max(-100, Math.min(100, dragStartOffsetY - deltaY * sensitivity));
	}

	function handleMouseUp() {
		isDragging = false;
	}

	function handleKeydown(e: KeyboardEvent) {
		if (e.key === 'Escape') {
			onCancel();
		}
	}
</script>

<svelte:window onmousemove={handleMouseMove} onmouseup={handleMouseUp} onkeydown={handleKeydown} />

<div class="flex h-full flex-col md:flex-row">
	<!-- Preview container with 4:3 aspect ratio -->
	<div class="bg-base-200 flex min-h-[300px] flex-1 items-center justify-center p-4">
		<div
			bind:this={previewContainer}
			class="relative w-full max-w-lg overflow-hidden"
			style="aspect-ratio: 4/3; background-color: {backgroundColor};"
		>
			<!-- 4:3 guide overlay -->
			<div
				class="pointer-events-none absolute inset-0 z-10 border-2 border-dashed border-white/30"
			></div>

			<!-- Draggable image -->
			<!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
			<img
				src={imageUrl}
				alt={image.title}
				class="h-full w-full {canPan ? 'cursor-move' : ''}"
				style="object-fit: {previewStyle().objectFit}; object-position: {previewStyle()
					.objectPosition}; transform: {previewStyle().transform};"
				onmousedown={handleMouseDown}
				draggable="false"
			/>

			{#if canPan}
				<div class="absolute bottom-2 left-2 z-20 bg-black/50 px-2 py-1 text-xs text-white/70">
					Zum Verschieben ziehen
				</div>
			{/if}
		</div>
	</div>

	<ImageEditorControls
		bind:zoom
		bind:backgroundColor
		{isSaving}
		{errorMessage}
		onReset={handleReset}
		onSave={handleSave}
		{onCancel}
	/>
</div>
