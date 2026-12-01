<script lang="ts">
	import type { TableRow } from '$lib/tableSchema';

	interface Props {
		fileData: TableRow[];
		error: string;
		onGenerate: () => void;
	}

	let { fileData, error, onGenerate }: Props = $props();

	/** Above this many rows the user is told that generation may take a while */
	const LARGE_DATASET_ROWS = 299;

	let withFlag = $derived(
		fileData.filter((row) => !!row.countryAlpha2Code && !row.alternativeImage).length
	);
	let withImage = $derived(fileData.filter((row) => !!row.alternativeImage).length);
</script>

{#if error}
	<div class="alert alert-error w-auto">
		<div class="text-center">
			<strong>PDF konnte nicht erstellt werden.</strong><br />{error}
		</div>
	</div>
{/if}
{#if fileData.length > LARGE_DATASET_ROWS}
	<div class="alert alert-warning w-auto">
		<div class="text-center">
			<strong>Großer Datensatz ({fileData.length} Reihen).</strong><br />Die Erstellung läuft im
			Hintergrund, kann aber etwas dauern. Bei Problemen die Datei in kleinere Teile aufteilen.
		</div>
	</div>
{/if}
<button class="btn btn-primary w-full max-w-lg" onclick={onGenerate}>
	<i class="fa-sharp fa-solid fa-wand-magic-sparkles w-5 h-5"></i>
	PDF erstellen
</button>
<div class="w-auto bg-base-200 p-6">
	<div class="grid grid-cols-2 items-center gap-2">
		<div class="col-span-2 dmun-h3">Datensatz</div>
		<div>Anzahl:</div>
		<div class="badge">{fileData.length}</div>
		<div>Mit Flagge:</div>
		<div class="badge">{withFlag}</div>
		<div>Mit Bild:</div>
		<div class="badge">{withImage}</div>
	</div>
</div>
