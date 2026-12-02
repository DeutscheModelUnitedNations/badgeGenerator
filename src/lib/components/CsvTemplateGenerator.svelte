<script lang="ts">
	import { SvelteSet } from 'svelte/reactivity';
	import { downloadTemplateCsv, templateColumns } from '$lib/ui/csvTemplate';

	const selectedHeaders = new SvelteSet(templateColumns.filter((c) => c.default).map((c) => c.key));

	function toggleHeader(key: string) {
		if (!selectedHeaders.delete(key)) selectedHeaders.add(key);
	}
</script>

<!-- Template generator -->
<div class="bg-base-200 w-full p-6">
	<h3 class="dmun-h3 mb-2">Leere Vorlage erstellen</h3>
	<p class="text-base-content/70 mb-3 text-sm">Wähle die Spalten für deine Vorlage:</p>

	<div class="mb-4 space-y-2">
		{#each templateColumns as header (header.key)}
			<label class="flex cursor-pointer items-start gap-2">
				<input
					type="checkbox"
					class="checkbox checkbox-sm mt-0.5"
					checked={selectedHeaders.has(header.key)}
					onchange={() => toggleHeader(header.key)}
				/>
				<div>
					<span class="font-bold">{header.label}</span>
					<span class="text-base-content/60 block text-xs">{header.description}</span>
				</div>
			</label>
		{/each}
	</div>

	<button
		class="btn btn-primary btn-sm w-full"
		onclick={() => downloadTemplateCsv(selectedHeaders)}
		disabled={selectedHeaders.size === 0}
	>
		<i class="ph-duotone ph-download-simple h-4 w-4"></i>
		Vorlage herunterladen
	</button>
</div>
