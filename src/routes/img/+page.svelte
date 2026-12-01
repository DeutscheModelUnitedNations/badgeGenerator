<script lang="ts">
	import { goto, invalidateAll } from '$app/navigation';
	import type { PageData } from './$types';
	import type { ImageListItem } from '$lib/types';
	import { deleteImage, renameImage } from '$lib/ui/imageApi';
	import { matchesQuery } from '$lib/ui/search';
	import DeleteConfirmModal from '$lib/components/DeleteConfirmModal.svelte';
	import DropZone from '$lib/components/DropZone.svelte';
	import ImageGrid from '$lib/components/ImageGrid.svelte';
	import ImageListIntro from '$lib/components/ImageListIntro.svelte';
	import ImagePreviewModal from '$lib/components/ImagePreviewModal.svelte';
	import ImageTable from '$lib/components/ImageTable.svelte';
	import ImageToolbar, { type ViewMode } from '$lib/components/ImageToolbar.svelte';
	import RenameModal from '$lib/components/RenameModal.svelte';
	import Toast from '$lib/components/Toast.svelte';

	let { data }: { data: PageData } = $props();

	// View state
	let viewMode = $state<ViewMode>('grid');
	let searchQuery = $state('');
	let sortField = $state(data.sort);
	let sortOrder = $state(data.order);

	// Modal state
	let previewImage = $state<ImageListItem | null>(null);
	let renameTarget = $state<ImageListItem | null>(null);
	let deleteConfirmImage = $state<ImageListItem | null>(null);

	// Toast notification
	let toastMessage = $state('');
	let toastType = $state<'success' | 'error'>('success');

	let filteredImages = $derived(
		data.images.filter((img) => matchesQuery(img.title, searchQuery))
	);

	// Persist view mode preference
	$effect(() => {
		const saved = localStorage.getItem('imageViewMode');
		if (saved === 'grid' || saved === 'table') {
			viewMode = saved;
		}
	});

	function setViewMode(mode: ViewMode) {
		viewMode = mode;
		localStorage.setItem('imageViewMode', mode);
	}

	function showToast(message: string, type: 'success' | 'error' = 'success') {
		toastMessage = message;
		toastType = type;
		setTimeout(() => {
			toastMessage = '';
		}, 3000);
	}

	function handleSort(field: string) {
		if (sortField === field) {
			sortOrder = sortOrder === 'asc' ? 'desc' : 'asc';
		} else {
			sortField = field;
			sortOrder = 'asc';
		}
		goto(`?sort=${sortField}&order=${sortOrder}`, { replaceState: true });
	}

	async function handleUpload(images: ImageListItem[]) {
		await invalidateAll();
		showToast(
			images.length === 1
				? `"${images[0].title}" wurde hochgeladen`
				: `${images.length} Bilder wurden hochgeladen`
		);
	}

	function handleCopy(title: string) {
		navigator.clipboard
			.writeText(title)
			.then(() => showToast(`"${title}" kopiert`))
			.catch(() => showToast('Kopieren fehlgeschlagen', 'error'));
	}

	async function handleRename(oldTitle: string, newTitle: string) {
		await renameImage(oldTitle, newTitle);
		await invalidateAll();
		showToast(`Bild wurde zu "${newTitle}" umbenannt`);
	}

	async function handleEdit(updatedImage: ImageListItem) {
		await invalidateAll();
		previewImage = updatedImage;
		showToast(`"${updatedImage.title}" wurde bearbeitet`);
	}

	async function confirmDelete(title: string) {
		try {
			await deleteImage(title);
			await invalidateAll();
			showToast(`"${title}" wurde gelöscht`);
		} catch {
			showToast('Löschen fehlgeschlagen', 'error');
		} finally {
			deleteConfirmImage = null;
		}
	}

	const actions = {
		onPreview: (image: ImageListItem) => (previewImage = image),
		onRename: (image: ImageListItem) => (renameTarget = image),
		onDelete: (image: ImageListItem) => (deleteConfirmImage = image),
		onCopy: handleCopy
	};
</script>

<svelte:head>
	<title>Bilderliste</title>
</svelte:head>

<div class="container mx-auto px-4 py-6 max-w-6xl">
	<ImageListIntro count={data.images.length} />

	<!-- Upload area -->
	<div class="flex justify-center mb-8">
		<DropZone onUpload={handleUpload} />
	</div>

	<div class="divider"></div>

	<ImageToolbar
		bind:searchQuery
		{sortField}
		{sortOrder}
		{viewMode}
		onSort={handleSort}
		onViewMode={setViewMode}
	/>

	<!-- Search result info -->
	{#if searchQuery && filteredImages.length !== data.images.length}
		<p class="text-sm text-base-content/60 mb-4">
			{filteredImages.length} von {data.images.length} Bildern
		</p>
	{/if}

	<!-- Image display -->
	{#if viewMode === 'grid'}
		<ImageGrid images={filteredImages} {...actions} />
	{:else}
		<ImageTable images={filteredImages} {...actions} />
	{/if}
</div>

<!-- Preview Modal -->
<ImagePreviewModal image={previewImage} onClose={() => (previewImage = null)} onEdit={handleEdit} />

<!-- Rename Modal -->
<RenameModal image={renameTarget} onClose={() => (renameTarget = null)} onRename={handleRename} />

<!-- Delete Confirmation Modal -->
{#if deleteConfirmImage}
	<DeleteConfirmModal
		image={deleteConfirmImage}
		onClose={() => (deleteConfirmImage = null)}
		onConfirm={() => deleteConfirmImage && confirmDelete(deleteConfirmImage.title)}
	/>
{/if}

<Toast message={toastMessage} type={toastType} />
