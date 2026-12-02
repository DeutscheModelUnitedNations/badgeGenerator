<script lang="ts">
	import type { ReviewFilter } from '$lib/ui/dataset';

	interface Props {
		query: string;
		filter: ReviewFilter;
		committee: string;
		committeeOptions: string[];
		shown: number;
		total: number;
	}

	let {
		query = $bindable(),
		filter = $bindable(),
		committee = $bindable(),
		committeeOptions,
		shown,
		total
	}: Props = $props();
</script>

<div class="flex w-full flex-col gap-2 md:flex-row md:items-center">
	<label class="input input-sm w-full md:max-w-xs">
		<i class="ph-duotone ph-magnifying-glass opacity-60"></i>
		<input
			type="search"
			placeholder="Suchen …"
			bind:value={query}
			aria-label="Zeilen durchsuchen"
		/>
	</label>
	<select class="select select-sm md:w-48" bind:value={filter} aria-label="Zeilen filtern">
		<option value="all">Alle Zeilen</option>
		<option value="issues">Mit Fehlern / Hinweisen</option>
		<option value="selected">Zum Drucken ausgewählt</option>
		<option value="unselected">Nicht ausgewählt</option>
	</select>
	{#if committeeOptions.length > 1}
		<select
			class="select select-sm md:w-56"
			bind:value={committee}
			aria-label="Nach Ausschuss filtern"
		>
			<option value="">Alle Ausschüsse</option>
			{#each committeeOptions as option (option)}
				<option value={option}>{option}</option>
			{/each}
		</select>
	{/if}
	<span class="text-base-content/60 text-sm md:ml-auto">
		{shown} von {total} Zeilen · Häkchen in der Kopfzeile wählt alle angezeigten aus
	</span>
</div>
