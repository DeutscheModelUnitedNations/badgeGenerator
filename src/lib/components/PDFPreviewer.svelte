<script lang="ts">
	import { onDestroy, untrack } from 'svelte';
	import WarningTable from './WarningTable.svelte';

	import { generatePDFInWorker } from '$lib/pdfWorkerClient';
	import {
		getGenerationPhase,
		getGenerationProgressPercent,
		getGenerationProgressText,
		resetGenerationProgress,
		setGenerationPhase,
		setGenerationProgress
	} from '$lib/stores/progress.svelte';
	import { tableSchema, type TableRow } from '$lib/tableSchema';
	import type { Brand, CountryNameLanguage, PDFType, PlacardTemplateOptions } from '$lib/types';
	import type { SafeParseError } from 'zod';
	import { addWarning, getWarnings, resetWarnings } from '$lib/stores/warnings.svelte';

	interface Props {
		fileData: any;
		brand: Brand;
		type: PDFType;
		showTrimBorder?: boolean;
		countryNameLanguage?: CountryNameLanguage;
		placardTemplate?: PlacardTemplateOptions;
		downloadFilename: string;
		loading: boolean;
	}
	let { fileData, brand, type, showTrimBorder = false, countryNameLanguage = 'deu', placardTemplate, downloadFilename, loading = $bindable() }: Props = $props();

	let validationFailed = $state<SafeParseError<TableRow>['error']['issues']>([]);
	let pdfUrl = $state('');
	let generationError = $state('');
	let abortController: AbortController | undefined;

	function setPdfUrl(url: string) {
		if (pdfUrl) URL.revokeObjectURL(pdfUrl);
		pdfUrl = url;
	}

	async function generate() {
		abortController?.abort();
		const controller = new AbortController();
		abortController = controller;

		loading = true;
		generationError = '';
		setPdfUrl('');
		resetGenerationProgress(fileData.length);
		resetWarnings();

		try {
			// Runs in a Web Worker; params are snapshotted because Svelte state
			// proxies cannot be sent to a worker.
			const pdfBytes = await generatePDFInWorker(
				$state.snapshot({
					fileData,
					brand,
					type,
					showTrimBorder,
					placardTemplate,
					countryNameLanguage
				}),
				{
					progress: (current, total) => setGenerationProgress(total, current),
					saving: () => setGenerationPhase('saving'),
					warning: addWarning
				},
				controller.signal
			);
			const blob = new Blob([new Uint8Array(pdfBytes)], { type: 'application/pdf' });
			setPdfUrl(URL.createObjectURL(blob));
		} catch (error) {
			if (error instanceof DOMException && error.name === 'AbortError') return;
			console.error('Error generating preview:', error);
			generationError = error instanceof Error ? error.message : String(error);
		} finally {
			if (abortController === controller) {
				abortController = undefined;
				loading = false;
			}
		}
	}

	function cancel() {
		abortController?.abort();
		abortController = undefined;
		loading = false;
	}

	onDestroy(() => {
		abortController?.abort();
		if (pdfUrl) URL.revokeObjectURL(pdfUrl);
	});

	$effect(() => {
		if (fileData) {
			const { success, error } = tableSchema.safeParse(fileData);
			if (!success) {
				validationFailed = error.issues;
				return;
			}
		}
	});

	// Any option change invalidates the current PDF (and a running generation)
	$effect(() => {
		brand;
		type;
		showTrimBorder;
		placardTemplate;
		countryNameLanguage;
		untrack(() => {
			cancel();
			setPdfUrl('');
		});
	});
</script>

<div class="flex w-full flex-col items-center justify-center gap-4">
	{#if validationFailed && validationFailed.length > 0}
		<div class="alert alert-warning !flex w-auto !flex-col !items-center !justify-center">
			<div class="text-center">
				<strong>Datenvalidierung Fehlgeschlagen</strong><br />Die Datei enthält Fehler, die das
				Erstellen des PDFs verhindern. Bitte korrigiere die Fehler und versuche es erneut.
			</div>
			<WarningTable errors={validationFailed} />
		</div>
	{:else if loading}
		<div class="flex flex-col items-center justify-center gap-2">
			<span class="loading loading-dots loading-lg text-primary"></span>
			{#if getGenerationPhase() === 'saving'}
				<progress class="progress progress-primary w-56"></progress>
				<span class="badge">PDF wird zusammengesetzt …</span>
			{:else}
				<progress
					class="progress progress-primary w-56"
					value={getGenerationProgressPercent() ?? 0}
					max="100"
				></progress>
				<div class="flex items-center justify-center gap-1 font-mono">
					<span class="badge">{getGenerationProgressText()}</span>
					<span class="badge">{getGenerationProgressPercent()}%</span>
				</div>
			{/if}
		</div>
		<div class="alert alert-info text-center">
			<span>
				<strong>Das PDF wird im Hintergrund erstellt.</strong><br />Je nach Seitenanzahl kann das
				einige Minuten dauern. Die Seite bleibt währenddessen bedienbar.
			</span>
		</div>
		<button class="btn btn-outline w-full max-w-lg" onclick={cancel}>
			<i class="fa-sharp fa-solid fa-xmark w-5 h-5"></i>
			Abbrechen
		</button>
	{:else if pdfUrl === ''}
		{#if generationError}
			<div class="alert alert-error w-auto">
				<div class="text-center">
					<strong>PDF konnte nicht erstellt werden.</strong><br />{generationError}
				</div>
			</div>
		{/if}
		{#if fileData.length > 299}
			<div class="alert alert-warning w-auto">
				<div class="text-center">
					<strong>Großer Datensatz ({fileData.length} Reihen).</strong><br />Die Erstellung läuft im
					Hintergrund, kann aber etwas dauern. Bei Problemen die Datei in kleinere Teile aufteilen.
				</div>
			</div>
		{/if}
		<button class="btn btn-primary w-full max-w-lg" disabled={loading} onclick={generate}>
			<i class="fa-sharp fa-solid fa-wand-magic-sparkles w-5 h-5"></i>
			PDF erstellen
		</button>
		<div class="w-auto bg-base-200 p-6">
			<div class="grid grid-cols-2 items-center gap-2">
				<div class="col-span-2 dmun-h3">Datensatz</div>
				<div>Anzahl:</div>
				<div class="badge">{fileData.length}</div>
				<div>Mit Flagge:</div>
				<div class="badge">
					{fileData.filter((row: TableRow) => !!row.countryAlpha2Code && !row.alternativeImage)
						.length}
				</div>
				<div>Mit Bild:</div>
				<div class="badge">
					{fileData.filter((row: TableRow) => !!row.alternativeImage).length}
				</div>
			</div>
		</div>
	{:else}
		{#if getWarnings().length > 0}
			<div class="alert alert-warning !flex w-auto !flex-col !items-center !justify-center">
				<div class="text-center">
					<strong>Warnungen</strong><br />Bei der PDF-Erstellung sind ein paar Warnungen aufgetreten.
					Bitte prüfe sie gründlich.
				</div>
				<WarningTable errors={getWarnings()} />
			</div>
		{:else}
			<div class="alert alert-success w-auto">
				<div class="text-center">
					<strong>PDF erfolgreich erstellt!</strong>
				</div>
			</div>
		{/if}
		<button
			class="btn btn-primary w-full max-w-lg"
			onclick={() => {
				const link = document.createElement('a');
				link.href = pdfUrl;
				link.download = downloadFilename;
				link.click();
			}}
		>
			<i class="fa-sharp fa-solid fa-download w-5 h-5"></i>
			PDF herunterladen
		</button>
		<embed src={pdfUrl} type="application/pdf" class="h-[80vh] w-full bg-white" />
	{/if}
</div>
