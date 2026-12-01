<script lang="ts">
	import { downloadTemplateCsv, templateColumns } from '$lib/ui/csvTemplate';

	let selectedHeaders = $state<Set<string>>(
		new Set(templateColumns.filter((c) => c.default).map((c) => c.key))
	);

	function toggleHeader(key: string) {
		const next = new Set(selectedHeaders);
		if (!next.delete(key)) next.add(key);
		selectedHeaders = next;
	}
</script>

<!-- Template generator -->
<div class="w-full max-w-lg bg-base-200 p-6">
	<h3 class="dmun-h3 mb-2">Leere Vorlage erstellen</h3>
	<p class="text-sm text-base-content/70 mb-3">Wähle die Spalten für deine Vorlage:</p>

	<div class="space-y-2 mb-4">
		{#each templateColumns as header}
			<label class="flex items-start gap-2 cursor-pointer">
				<input
					type="checkbox"
					class="checkbox checkbox-sm mt-0.5"
					checked={selectedHeaders.has(header.key)}
					onchange={() => toggleHeader(header.key)}
				/>
				<div>
					<span class="font-bold">{header.label}</span>
					<span class="text-xs text-base-content/60 block">{header.description}</span>
				</div>
			</label>
		{/each}
	</div>

	<button
		class="btn btn-primary btn-sm w-full"
		onclick={() => downloadTemplateCsv(selectedHeaders)}
		disabled={selectedHeaders.size === 0}
	>
		<i class="ph-duotone ph-download-simple w-4 h-4"></i>
		Vorlage herunterladen
	</button>
</div>
