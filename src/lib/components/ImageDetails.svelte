<script lang="ts">
	import type { ImageListItem } from '$lib/types';
	import { formatDate, formatFileSize } from '$lib/ui/format';

	interface Props {
		image: ImageListItem;
		onClose: () => void;
		onEditClick: () => void;
	}

	let { image, onClose, onEditClick }: Props = $props();

	/** Label/value rows; rows without a value are hidden */
	let rows = $derived(
		[
			{ label: 'Dateiformat', value: image.extension, class: 'font-bold uppercase' },
			{
				label: 'Abmessungen',
				value: image.width && image.height ? `${image.width} x ${image.height} px` : '',
				class: 'font-bold'
			},
			{
				label: 'Dateigröße',
				value: image.fileSize ? formatFileSize(image.fileSize) : '',
				class: 'font-bold'
			},
			{
				label: 'Hochgeladen am',
				value: image.createdAt ? formatDate(image.createdAt, true) : '',
				class: 'font-bold'
			}
		].filter((row, i) => i === 0 || row.value)
	);
</script>

<!-- Info sidebar -->
<div class="w-full md:w-72 p-4 border-t md:border-t-0 md:border-l border-base-300">
	<div class="flex justify-between items-start mb-4">
		<h3 class="text-lg font-bold break-all pr-2">{image.title}</h3>
		<button class="btn btn-ghost btn-sm btn-square" onclick={onClose} aria-label="Close">
			<i class="fa-sharp fa-solid fa-xmark w-5 h-5"></i>
		</button>
	</div>

	<div class="space-y-3 text-sm">
		{#each rows as row (row.label)}
			<div>
				<p class="text-base-content/60">{row.label}</p>
				<p class={row.class}>{row.value}</p>
			</div>
		{/each}
	</div>

	<div class="mt-6 space-y-2">
		<button class="btn btn-outline btn-block" onclick={onEditClick}>
			<i class="fa-sharp fa-solid fa-pen-to-square w-4 h-4"></i>
			Bearbeiten
		</button>
		<a
			href="{image.url}?v={image.fileSize}"
			download="{image.title}.{image.extension}"
			class="btn btn-primary btn-block"
		>
			<i class="fa-sharp fa-solid fa-download w-4 h-4"></i>
			Herunterladen
		</a>
	</div>
</div>
