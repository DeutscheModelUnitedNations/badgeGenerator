<script lang="ts">
	import type { ImageListItem } from '$lib/types';
	import type { ImageActions } from '$lib/ui/format';
	import ImageCard from './ImageCard.svelte';

	interface Props extends ImageActions {
		images: ImageListItem[];
	}

	let { images, ...actions }: Props = $props();
</script>

{#if images.length === 0}
	<div class="text-base-content/60 py-12 text-center">
		<i class="ph-duotone ph-image mb-4 text-5xl opacity-50"></i>
		<p class="text-lg font-bold">Keine Bilder gefunden</p>
		<p class="mt-1 text-sm">Lade dein erstes Bild hoch, um loszulegen</p>
	</div>
{:else}
	<div class="grid grid-cols-1 gap-4 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
		{#each images as image (image.title)}
			<ImageCard {image} {...actions} />
		{/each}
	</div>
{/if}
