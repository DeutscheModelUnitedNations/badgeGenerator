<script lang="ts">
	import type { WizardState } from '$lib/stores/wizard.svelte';
	import { downloadUrl, formatFileSize } from '$lib/ui/format';
	import { printHints, productInfo } from '$lib/ui/products';
	import type { GenerationJob } from '$lib/ui/generationJob';
	import JobStatusBadge from './JobStatusBadge.svelte';
	import JobWarnings from './JobWarnings.svelte';

	interface Props {
		wizard: WizardState;
		job: GenerationJob;
		/** Dataset indices of the generated rows */
		rowIndices: number[];
		/** Shows the "Ansehen" button (when several PDFs are done) */
		canView: boolean;
		viewed: boolean;
		onView: () => void;
	}

	let { wizard, job, rowIndices, canView, viewed, onView }: Props = $props();

	let product = $derived(productInfo(job.type));
	let percent = $derived(job.total ? Math.floor((job.current / job.total) * 100) : 0);
	let hints = $derived(
		printHints(job.type, {
			layout: wizard.design.sheetLayout,
			hasBackPage:
				product.usesTemplate && !!wizard.template.state.bytes && wizard.template.mode !== 'front'
		})
	);

	/** Remaining time, extrapolated from the rows done so far */
	function eta(): string {
		if (job.current < 3) return '';
		const perRow = (Date.now() - job.startedAt) / job.current;
		const seconds = Math.ceil(((job.total - job.current) * perRow) / 1000);
		return seconds > 90 ? `noch ca. ${Math.ceil(seconds / 60)} min` : `noch ca. ${seconds} s`;
	}
</script>

<article
	class="flex flex-col gap-3 border p-5 {job.status === 'done'
		? 'border-primary'
		: 'border-base-300'}"
>
	<header class="flex items-start gap-3">
		<i class="ph-duotone {product.icon} text-primary text-3xl"></i>
		<div class="min-w-0 flex-1">
			<h2 class="font-bold">{product.title}</h2>
			<p class="text-base-content/70 truncate text-sm">{job.filename}</p>
		</div>
		<JobStatusBadge status={job.status} />
	</header>

	{#if job.status === 'running'}
		<progress class="progress progress-primary w-full" value={percent} max="100"></progress>
		<p class="flex justify-between font-mono text-sm">
			<span>{job.current}/{job.total} · {percent} %</span>
			<span class="text-base-content/60">{eta()}</span>
		</p>
	{:else if job.status === 'saving'}
		<progress class="progress progress-primary w-full"></progress>
		<p class="text-sm">PDF wird zusammengesetzt …</p>
	{:else if job.status === 'error'}
		<div class="alert alert-error"><span>{job.error}</span></div>
	{:else if job.status === 'done'}
		<div class="flex flex-wrap gap-2">
			<button class="btn btn-primary" onclick={() => downloadUrl(job.url!, job.filename)}>
				<i class="ph-duotone ph-download-simple"></i>
				Herunterladen
				<span class="text-xs opacity-80">{formatFileSize(job.bytes?.length)}</span>
			</button>
			{#if canView}
				<button class="btn btn-ghost" onclick={onView} aria-pressed={viewed}>
					<i class="ph-duotone ph-eye"></i>
					Ansehen
				</button>
			{/if}
		</div>
		<ul class="text-base-content/80 flex flex-col gap-1 text-sm">
			{#each hints as hint (hint)}
				<li class="flex gap-2"><i class="ph-duotone ph-printer text-primary mt-0.5"></i>{hint}</li>
			{/each}
		</ul>
	{/if}

	<JobWarnings warnings={job.warnings} {rowIndices} onShowRow={(row) => wizard.showRow(row)} />
</article>
