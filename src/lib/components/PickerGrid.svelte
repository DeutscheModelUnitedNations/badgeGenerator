<script lang="ts" generics="T">
	interface Props {
		items: T[];
		src: (item: T) => string;
		label: (item: T) => string;
		onSelect: (item: T) => void;
	}

	let { items, src, label, onSelect }: Props = $props();
</script>

<div class="grid grid-cols-3 sm:grid-cols-4 gap-3">
	{#each items as item}
		<button
			type="button"
			class="group relative aspect-[4/3] bg-base-200 overflow-hidden hover:ring-2 hover:ring-primary focus:ring-2 focus:ring-primary transition-all"
			onclick={() => onSelect(item)}
		>
			<img src={src(item)} alt={label(item)} class="w-full h-full object-cover" />
			<div class="absolute inset-x-0 bottom-0 bg-neutral/90 p-2">
				<p class="text-white text-xs truncate">{label(item)}</p>
			</div>
		</button>
	{/each}
</div>
