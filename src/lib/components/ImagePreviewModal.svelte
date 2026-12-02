<script lang="ts">
	import type { ImageListItem, ImageEditSettings } from '$lib/types';
	import { editImage } from '$lib/ui/imageApi';
	import ImageDetails from './ImageDetails.svelte';
	import ImageEditor from './ImageEditor.svelte';
	import Modal from './Modal.svelte';

	interface Props {
		image: ImageListItem | null;
		onClose: () => void;
		onEdit?: (image: ImageListItem) => void;
	}

	let { image, onClose, onEdit }: Props = $props();

	let isEditing = $state(false);

	// Reset edit state when modal closes or image changes
	$effect(() => {
		if (!image) {
			isEditing = false;
		}
	});

	async function handleSave(settings: ImageEditSettings) {
		if (!image) return;
		const updatedImage = await editImage(image.title, settings);
		isEditing = false;
		onEdit?.(updatedImage);
	}
</script>

{#if image}
	<Modal
		{onClose}
		panelClass="relative max-w-5xl w-full max-h-[90vh] flex flex-col md:flex-row bg-base-100 overflow-hidden"
	>
		{#if isEditing}
			<!-- Edit mode -->
			<ImageEditor {image} onSave={handleSave} onCancel={() => (isEditing = false)} />
		{:else}
			<!-- View mode -->
			<!-- Image container -->
			<div class="bg-base-200 flex min-h-[300px] flex-1 items-center justify-center p-4">
				{#key `${image.url}-${image.fileSize}`}
					<img
						src="{image.url}?v={image.fileSize}"
						alt={image.title}
						class="max-h-[70vh] max-w-full object-contain"
					/>
				{/key}
			</div>

			<ImageDetails {image} {onClose} onEditClick={() => (isEditing = true)} />
		{/if}
	</Modal>
{/if}
