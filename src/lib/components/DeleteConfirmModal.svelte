<script lang="ts">
	import type { ImageListItem } from '$lib/types';
	import Modal from './Modal.svelte';

	interface Props {
		image: ImageListItem;
		onClose: () => void;
		onConfirm: () => void;
	}

	let { image, onClose, onConfirm }: Props = $props();
</script>

<Modal {onClose} panelClass="bg-base-100 max-w-sm w-full p-6">
	<h3 class="dmun-h3 mb-2">Bild löschen?</h3>
	<p class="text-base-content/70 mb-4">
		Möchtest du <strong>"{image.title}"</strong> wirklich löschen? Diese Aktion kann nicht rückgängig
		gemacht werden.
	</p>
	<div class="flex justify-end gap-2">
		<button class="btn btn-ghost" onclick={onClose}>Abbrechen</button>
		<button class="btn btn-error" onclick={onConfirm}>Löschen</button>
	</div>
</Modal>
