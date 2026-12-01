<script lang="ts">
	import { onDestroy, untrack } from 'svelte';
	import WarningTable from './WarningTable.svelte';

	import { generatePDFInWorker } from '$lib/pdfWorkerClient';
	import GenerateStart from './GenerateStart.svelte';
	import GenerationProgress from './GenerationProgress.svelte';
	import PdfResult from './PdfResult.svelte';
	import {
		resetGenerationProgress,
		setGenerationPhase,
		setGenerationProgress
	} from '$lib/stores/progress.svelte';
	import { tableSchema, type TableRow } from '$lib/tableSchema';
	import type { Brand, CountryNameLanguage, PDFType, PlacardTemplateOptions } from '$lib/types';
	import type { SafeParseError } from 'zod';
	import { addWarning, resetWarnings } from '$lib/stores/warnings.svelte';

	interface Props {
		fileData: TableRow[];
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
	{#if validationFailed.length > 0}
		<div class="alert alert-warning !flex w-auto !flex-col !items-center !justify-center">
			<div class="text-center">
				<strong>Datenvalidierung Fehlgeschlagen</strong><br />Die Datei enthält Fehler, die das
				Erstellen des PDFs verhindern. Bitte korrigiere die Fehler und versuche es erneut.
			</div>
			<WarningTable errors={validationFailed} />
		</div>
	{:else if loading}
		<GenerationProgress onCancel={cancel} />
	{:else if pdfUrl === ''}
		<GenerateStart {fileData} error={generationError} onGenerate={generate} />
	{:else}
		<PdfResult {pdfUrl} {downloadFilename} />
	{/if}
</div>
