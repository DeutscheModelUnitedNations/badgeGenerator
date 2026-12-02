<script lang="ts">
	import type { ImageListItem } from '$lib/types';
	import { formatDate, formatFileSize, imageActionList, type ImageActions } from '$lib/ui/format';

	interface Props extends ImageActions {
		image: ImageListItem;
	}

	let { image, ...actions }: Props = $props();
</script>

<div class="card bg-base-200">
	<button
		type="button"
		class="group relative w-full cursor-pointer"
		onclick={() => actions.onPreview?.(image)}
		aria-label="Vorschau für {image.title}"
	>
		<img
			src="{image.url}?preview&v={image.fileSize}"
			alt={image.title}
			class="h-40 w-full object-cover"
			loading="lazy"
		/>
		<div
			class="absolute inset-0 flex items-center justify-center bg-black/50 opacity-0 transition-opacity group-hover:opacity-100"
		>
			<i class="ph-duotone ph-magnifying-glass-plus text-3xl text-white"></i>
		</div>
	</button>

	<div class="card-body p-3">
		<h3 class="card-title truncate text-sm" title={image.title}>{image.title}</h3>

		<div class="text-base-content/60 flex flex-wrap gap-1 text-xs">
			<span class="badge badge-sm badge-ghost">.{image.extension}</span>
			{#if image.width && image.height}
				<span class="badge badge-sm badge-ghost">{image.width}x{image.height}</span>
			{/if}
			{#if image.fileSize}
				<span class="badge badge-sm badge-ghost">{formatFileSize(image.fileSize)}</span>
			{/if}
		</div>

		{#if image.createdAt}
			<p class="text-base-content/50 text-xs">{formatDate(image.createdAt)}</p>
		{/if}

		<div class="card-actions mt-2 justify-end">
			<div class="dropdown dropdown-end">
				<div tabindex="0" role="button" class="btn btn-ghost btn-xs">
					<i class="ph-duotone ph-dots-three-vertical h-4 w-4"></i>
				</div>
				<ul class="dropdown-content menu bg-base-100 border-base-300 z-10 w-40 border p-2">
					{#each imageActionList(image, actions) as action (action.label)}
						<li>
							<button class={action.danger ? 'text-error' : undefined} onclick={action.run}>
								<i class="ph-duotone {action.icon} h-4 w-4"></i>
								{action.label}
							</button>
						</li>
					{/each}
				</ul>
			</div>
		</div>
	</div>
</div>
