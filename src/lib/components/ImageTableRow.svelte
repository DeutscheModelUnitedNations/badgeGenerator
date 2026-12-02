<script lang="ts">
	import type { ImageListItem } from '$lib/types';
	import { formatDate, formatFileSize, imageActionList, type ImageActions } from '$lib/ui/format';

	interface Props extends ImageActions {
		image: ImageListItem;
	}

	let { image, ...actions }: Props = $props();
</script>

<tr class="hover">
	<td>
		<button
			class="h-12 w-16 cursor-pointer overflow-hidden"
			onclick={() => actions.onPreview?.(image)}
		>
			<img
				src="{image.url}?preview&v={image.fileSize}"
				alt={image.title}
				class="h-full w-full object-cover"
				loading="lazy"
			/>
		</button>
	</td>
	<td>
		<span class="block max-w-xs truncate font-bold" title={image.title}>{image.title}</span>
	</td>
	<td class="hidden sm:table-cell">
		<span class="badge badge-ghost badge-sm uppercase">{image.extension}</span>
	</td>
	<td class="text-base-content/70 hidden md:table-cell">
		{formatFileSize(image.fileSize)}
	</td>
	<td class="text-base-content/70 hidden lg:table-cell">
		{formatDate(image.createdAt)}
	</td>
	<td>
		<div class="flex gap-1">
			{#each imageActionList(image, actions) as action (action.label)}
				<button
					class={['btn btn-ghost btn-xs', action.danger && 'text-error']}
					onclick={action.run}
					title={action.title}
				>
					<i class="ph-duotone {action.icon} h-4 w-4"></i>
				</button>
			{/each}
		</div>
	</td>
</tr>
