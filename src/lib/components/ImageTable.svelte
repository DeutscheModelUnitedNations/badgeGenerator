<script lang="ts">
	import type { ImageListItem } from '$lib/types';
	import type { ImageActions } from '$lib/ui/format';
	import ImageTableRow from './ImageTableRow.svelte';

	interface Props extends ImageActions {
		images: ImageListItem[];
	}

	let { images, ...actions }: Props = $props();
</script>

{#if images.length === 0}
	<div class="text-base-content/60 py-12 text-center">
		<p class="text-lg font-bold">Keine Bilder gefunden</p>
	</div>
{:else}
	<div class="overflow-x-auto">
		<table class="table w-full">
			<thead>
				<tr>
					<th class="w-20">Vorschau</th>
					<th>Name</th>
					<th class="hidden sm:table-cell">Typ</th>
					<th class="hidden md:table-cell">Größe</th>
					<th class="hidden lg:table-cell">Datum</th>
					<th class="w-32">Aktionen</th>
				</tr>
			</thead>
			<tbody>
				{#each images as image (image.title)}
					<ImageTableRow {image} {...actions} />
				{/each}
			</tbody>
		</table>
	</div>
{/if}
