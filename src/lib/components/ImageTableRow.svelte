<script lang="ts">
	import type { ImageListItem } from '$lib/types';
	import {
		formatDate,
		formatFileSize,
		imageActionList,
		type ImageActions
	} from '$lib/ui/format';

	interface Props extends ImageActions {
		image: ImageListItem;
	}

	let { image, ...actions }: Props = $props();
</script>

<tr class="hover">
	<td>
		<button
			class="w-16 h-12 overflow-hidden cursor-pointer"
			onclick={() => actions.onPreview?.(image)}
		>
			<img
				src="{image.url}?preview&v={image.fileSize}"
				alt={image.title}
				class="w-full h-full object-cover"
				loading="lazy"
			/>
		</button>
	</td>
	<td>
		<span class="font-bold truncate max-w-xs block" title={image.title}>{image.title}</span>
	</td>
	<td class="hidden sm:table-cell">
		<span class="badge badge-ghost badge-sm uppercase">{image.extension}</span>
	</td>
	<td class="hidden md:table-cell text-base-content/70">
		{formatFileSize(image.fileSize)}
	</td>
	<td class="hidden lg:table-cell text-base-content/70">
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
					<i class="fa-sharp fa-solid {action.icon} w-4 h-4"></i>
				</button>
			{/each}
		</div>
	</td>
</tr>
