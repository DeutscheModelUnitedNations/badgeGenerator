<script lang="ts">
	import type { ImageListItem } from '$lib/types';
	import { fetchImageList } from '$lib/ui/imageApi';
	import { errorMessage } from '$lib/ui/format';
	import { filterByTitle } from '$lib/ui/search';
	import EmptyState from './EmptyState.svelte';
	import PickerGrid from './PickerGrid.svelte';
	import SearchModal from './SearchModal.svelte';

	interface Props {
		onSelect: (title: string) => void;
		onClose: () => void;
	}

	let { onSelect, onClose }: Props = $props();

	let images = $state<ImageListItem[]>([]);
	let isLoading = $state(true);
	let error = $state('');
	let searchQuery = $state('');

	let filteredImages = $derived(filterByTitle(images, searchQuery));

	// Fetch images on mount
	$effect(() => {
		fetchImageList()
			.then((list) => (images = list))
			.catch((e) => (error = errorMessage(e)))
			.finally(() => (isLoading = false));
	});
</script>

<SearchModal title="Bild auswählen" placeholder="Bild suchen..." bind:query={searchQuery} {onClose}>
	{#if isLoading}
		<div class="flex justify-center items-center py-8">
			<span class="loading loading-spinner loading-lg"></span>
		</div>
	{:else if error}
		<div class="alert alert-error">
			<span>{error}</span>
		</div>
	{:else if images.length === 0}
		<EmptyState
			message="Keine Bilder vorhanden."
			hint="Lade Bilder in der Bilderliste hoch."
		/>
	{:else if filteredImages.length === 0}
		<EmptyState message="Keine Bilder gefunden." />
	{:else}
		<PickerGrid
			items={filteredImages}
			src={(image) => `/api/img/${encodeURIComponent(image.title)}?preview`}
			label={(image) => image.title}
			onSelect={(image) => onSelect(image.title)}
		/>
	{/if}
</SearchModal>
