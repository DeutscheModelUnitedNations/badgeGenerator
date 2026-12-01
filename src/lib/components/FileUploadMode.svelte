<script lang="ts">
	import type { TableSchema } from '$lib/tableSchema';
	import { parseSpreadsheet } from '$lib/ui/spreadsheet';
	import CsvTemplateGenerator from './CsvTemplateGenerator.svelte';

	interface Props {
		setFileData: (data: TableSchema) => void;
	}

	let { setFileData }: Props = $props();

	async function handleFile(e: Event) {
		const file = (e.target as HTMLInputElement).files?.[0];
		if (file) setFileData(parseSpreadsheet(await file.arrayBuffer(), file.name));
	}
</script>

<!-- File upload mode -->
<h2 class="dmun-h2 w-full max-w-lg">Quelldatei (.xlsx oder .csv) hier ablegen</h2>
<input
	type="file"
	accept=".xlsx,.csv"
	multiple={false}
	class="file-input file-input-primary w-full max-w-lg"
	onchange={handleFile}
/>

<div class="divider mx-auto w-full max-w-lg"></div>

<h2 class="dmun-h2 w-full max-w-lg">Vorlagen</h2>
<div class="join w-full max-w-lg">
	<a href="/sample/badges.csv" download="sample-badges.csv" class="btn btn-primary join-item">
		<i class="fa-sharp fa-solid fa-download w-4 h-4"></i>
		Beispiel CSV
	</a>
</div>

<CsvTemplateGenerator />
