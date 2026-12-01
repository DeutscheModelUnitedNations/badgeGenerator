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

<div class="card bg-base-200">
	<button
		type="button"
		class="relative group cursor-pointer w-full"
		onclick={() => actions.onPreview?.(image)}
		aria-label="Vorschau für {image.title}"
	>
		<img
			src="{image.url}?preview&v={image.fileSize}"
			alt={image.title}
			class="w-full h-40 object-cover"
			loading="lazy"
		/>
		<div
			class="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center"
		>
			<i class="fa-sharp fa-solid fa-magnifying-glass-plus text-white text-3xl"></i>
		</div>
	</button>

	<div class="card-body p-3">
		<h3 class="card-title text-sm truncate" title={image.title}>{image.title}</h3>

		<div class="flex flex-wrap gap-1 text-xs text-base-content/60">
			<span class="badge badge-sm badge-ghost">.{image.extension}</span>
			{#if image.width && image.height}
				<span class="badge badge-sm badge-ghost">{image.width}x{image.height}</span>
			{/if}
			{#if image.fileSize}
				<span class="badge badge-sm badge-ghost">{formatFileSize(image.fileSize)}</span>
			{/if}
		</div>

		{#if image.createdAt}
			<p class="text-xs text-base-content/50">{formatDate(image.createdAt)}</p>
		{/if}

		<div class="card-actions justify-end mt-2">
			<div class="dropdown dropdown-end">
				<div tabindex="0" role="button" class="btn btn-ghost btn-xs">
					<i class="fa-sharp fa-solid fa-ellipsis-vertical w-4 h-4"></i>
				</div>
				<ul class="dropdown-content z-10 menu p-2 bg-base-100 border border-base-300 w-40">
					{#each imageActionList(image, actions) as action (action.label)}
						<li>
							<button class={action.danger ? 'text-error' : undefined} onclick={action.run}>
								<i class="fa-sharp fa-solid {action.icon} w-4 h-4"></i>
								{action.label}
							</button>
						</li>
					{/each}
				</ul>
			</div>
		</div>
	</div>
</div>
