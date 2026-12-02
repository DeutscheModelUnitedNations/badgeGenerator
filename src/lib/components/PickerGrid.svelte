<script lang="ts" generics="T">
	interface Props {
		items: T[];
		src: (item: T) => string;
		label: (item: T) => string;
		onSelect: (item: T) => void;
	}

	let { items, src, label, onSelect }: Props = $props();
</script>

<div class="grid grid-cols-3 gap-3 sm:grid-cols-4">
	{#each items as item, i (i)}
		<button
			type="button"
			class="group bg-base-200 hover:ring-primary focus:ring-primary relative aspect-[4/3] overflow-hidden transition-all hover:ring-2 focus:ring-2"
			onclick={() => onSelect(item)}
		>
			<img src={src(item)} alt={label(item)} class="h-full w-full object-cover" />
			<div class="bg-neutral/90 absolute inset-x-0 bottom-0 p-2">
				<p class="truncate text-xs text-white">{label(item)}</p>
			</div>
		</button>
	{/each}
</div>
