<script lang="ts">
	import { onDestroy, onMount } from 'svelte';
	import type { WizardState } from '$lib/stores/wizard.svelte';
	import type { PDFType } from '$lib/types';
	import { generatePDFInWorker } from '$lib/pdfWorkerClient';
	import { generationParams } from '$lib/ui/designSettings';
	import { downloadUrl } from '$lib/ui/format';
	import { isActive, type GenerationJob } from '$lib/ui/generationJob';
	import { productFilename, productInfo, sortProducts } from '$lib/ui/products';
	import { createZip } from '$lib/ui/zip';
	import JobCard from './JobCard.svelte';
	import StepHeader from './StepHeader.svelte';
	import StepNav from './StepNav.svelte';

	let { wizard }: { wizard: WizardState } = $props();

	/** Above this many rows the user is told that generation may take a while */
	const LARGE_DATASET_ROWS = 300;

	let jobs = $state<GenerationJob[]>([]);
	let viewing = $state<PDFType>();
	let controller: AbortController | undefined;
	/** Dataset indices of the generated rows (warning paths refer to positions in this list) */
	let rowIndices = $state<number[]>([]);

	let running = $derived(jobs.some(isActive));
	let finished = $derived(jobs.filter((j) => j.status === 'done'));
	let viewed = $derived(finished.find((j) => j.type === viewing) ?? finished[0]);

	function revokeAll() {
		for (const job of jobs) if (job.url) URL.revokeObjectURL(job.url);
	}

	async function runJob(
		job: GenerationJob,
		params: ReturnType<typeof generationParams>,
		signal: AbortSignal
	) {
		job.status = 'running';
		job.startedAt = Date.now();
		try {
			const bytes = await generatePDFInWorker(
				params,
				{
					progress: (done, total) => {
						job.current = done;
						job.total = total;
					},
					saving: () => (job.status = 'saving'),
					warning: (warning) => job.warnings.push(warning)
				},
				signal
			);
			job.bytes = bytes;
			job.url = URL.createObjectURL(new Blob([new Uint8Array(bytes)], { type: 'application/pdf' }));
			job.status = 'done';
		} catch (e) {
			if (e instanceof DOMException && e.name === 'AbortError') return;
			job.status = 'error';
			job.error = e instanceof Error ? e.message : String(e);
		}
	}

	async function start() {
		controller?.abort();
		revokeAll();
		const current = new AbortController();
		controller = current;
		rowIndices = [...wizard.selectedIndices];
		const rows = $state.snapshot(wizard.selectedRows);
		const design = $state.snapshot(wizard.design);
		const template = $state.snapshot(wizard.template);
		jobs = sortProducts(design.types).map((type) => ({
			type,
			filename: productFilename(type, design.brand),
			status: 'waiting',
			current: 0,
			total: rows.length,
			startedAt: 0,
			warnings: []
		}));
		for (const job of jobs) {
			if (current.signal.aborted) return;
			await runJob(job, generationParams(job.type, rows, design, template), current.signal);
		}
	}

	function cancel() {
		controller?.abort();
		for (const job of jobs) if (isActive(job)) job.status = 'cancelled';
	}

	function downloadZip() {
		const zip = createZip(finished.map((j) => ({ name: j.filename, data: j.bytes! })));
		const url = URL.createObjectURL(new Blob([zip as BlobPart], { type: 'application/zip' }));
		downloadUrl(url, `Schilder_${new Date().toISOString().slice(0, 10)}.zip`);
		URL.revokeObjectURL(url);
	}

	onMount(start);
	onDestroy(() => {
		controller?.abort();
		revokeAll();
	});
</script>

<StepHeader
	title="Herunterladen"
	subtitle={running
		? 'Die PDFs werden im Hintergrund erstellt – die Seite bleibt bedienbar.'
		: `${finished.length} von ${jobs.length} PDFs fertig.`}
>
	{#snippet actions()}
		{#if running}
			<button class="btn btn-outline btn-sm" onclick={cancel}>
				<i class="ph-duotone ph-x"></i>
				Abbrechen
			</button>
		{:else}
			<button class="btn btn-outline btn-sm" onclick={start}>
				<i class="ph-duotone ph-arrow-clockwise"></i>
				Neu erstellen
			</button>
			{#if finished.length > 1}
				<button class="btn btn-primary btn-sm" onclick={downloadZip}>
					<i class="ph-duotone ph-file-zip"></i>
					Alle als ZIP
				</button>
			{/if}
		{/if}
	{/snippet}
</StepHeader>

{#if running && wizard.selectedRows.length >= LARGE_DATASET_ROWS}
	<div class="alert alert-info w-full">
		<i class="ph-duotone ph-hourglass-medium text-xl"></i>
		<span>
			<strong>Großer Datensatz ({wizard.selectedRows.length} Schilder).</strong> Das kann einige Minuten
			dauern. Bei Problemen im Prüfen-Schritt nur einen Teil auswählen (z. B. nach Ausschuss filtern).
		</span>
	</div>
{/if}

<div class="grid w-full gap-4 {jobs.length > 1 ? 'md:grid-cols-2' : ''}">
	{#each jobs as job (job.type)}
		<JobCard
			{wizard}
			{job}
			{rowIndices}
			canView={finished.length > 1}
			viewed={viewed?.type === job.type}
			onView={() => (viewing = job.type)}
		/>
	{/each}
</div>

{#if viewed?.url}
	<section class="flex w-full flex-col gap-2" aria-label="PDF-Ansicht">
		<h2 class="dmun-h2">{productInfo(viewed.type).title}</h2>
		<iframe
			src={viewed.url}
			title="PDF: {viewed.filename}"
			class="border-base-300 h-[80vh] w-full border bg-white"
		></iframe>
	</section>
{/if}

<StepNav
	onBack={() => wizard.goTo('design')}
	backLabel="Gestaltung ändern"
	onNext={() => wizard.goTo('data')}
	nextLabel="Andere Daten laden"
	nextIcon="ph-upload-simple"
/>
