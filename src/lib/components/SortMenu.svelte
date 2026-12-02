<script lang="ts">
	interface Props {
		sortField: string;
		sortOrder: string;
		onSort: (field: string) => void;
	}

	let { sortField, sortOrder, onSort }: Props = $props();

	const sortOptions = [
		{ field: 'title', label: 'Name' },
		{ field: 'createdAt', label: 'Datum' },
		{ field: 'extension', label: 'Typ' },
		{ field: 'fileSize', label: 'Größe' }
	];

	function sortIndicator(field: string) {
		if (sortField !== field) return '';
		return sortOrder === 'asc' ? '↑' : '↓';
	}
</script>

<!-- Sort dropdown -->
<div class="dropdown dropdown-end">
	<div tabindex="0" role="button" class="btn btn-ghost gap-2">
		<i class="ph-duotone ph-sort-descending h-4 w-4"></i>
		Sortieren
	</div>
	<ul class="dropdown-content menu bg-base-100 border-base-300 z-10 w-52 border p-2">
		{#each sortOptions as option (option.field)}
			<li>
				<button class:active={sortField === option.field} onclick={() => onSort(option.field)}>
					{option.label}
					{sortIndicator(option.field)}
				</button>
			</li>
		{/each}
	</ul>
</div>
