<script lang="ts" module>
	export type ViewMode = 'grid' | 'table';
</script>

<script lang="ts">
	import SortMenu from './SortMenu.svelte';

	interface Props {
		searchQuery: string;
		sortField: string;
		sortOrder: string;
		viewMode: ViewMode;
		onSort: (field: string) => void;
		onViewMode: (mode: ViewMode) => void;
	}

	let {
		searchQuery = $bindable(),
		sortField,
		sortOrder,
		viewMode,
		onSort,
		onViewMode
	}: Props = $props();

	const viewOptions = [
		{ mode: 'grid', title: 'Rasteransicht', icon: 'fa-grid-2' },
		{ mode: 'table', title: 'Listenansicht', icon: 'fa-list' }
	] as const;
</script>

<!-- Toolbar -->
<div class="flex flex-col sm:flex-row gap-3 mb-6">
	<!-- Search -->
	<div class="flex-1">
		<input
			type="text"
			placeholder="Bilder suchen..."
			class="input input-bordered w-full max-w-sm"
			bind:value={searchQuery}
		/>
	</div>

	<SortMenu {sortField} {sortOrder} {onSort} />

	<!-- View toggle -->
	<div class="join">
		{#each viewOptions as option (option.mode)}
			<button
				class="btn btn-sm join-item {viewMode === option.mode ? 'btn-active' : ''}"
				onclick={() => onViewMode(option.mode)}
				title={option.title}
			>
				<i class="fa-sharp fa-solid {option.icon} w-4 h-4"></i>
			</button>
		{/each}
	</div>
</div>
