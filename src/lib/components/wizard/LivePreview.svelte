<script lang="ts">
	import { onDestroy } from 'svelte';
	import type { WizardState } from '$lib/stores/wizard.svelte';
	import type { PDFType } from '$lib/types';
	import { generatePDFInWorker } from '$lib/pdfWorkerClient';
	import { noopReporter } from '$lib/generationEvents';
	import { generationParams } from '$lib/ui/designSettings';
	import { rowLabel } from '$lib/ui/dataset';
	import { productInfo, sortProducts } from '$lib/ui/products';
	import { resolveTableData } from '$lib/dataResolver';
	import { renderFirstPage } from '$lib/ui/pdfRender';

	let { wizard }: { wizard: WizardState } = $props();

	/** Position within the selected rows */
	let position = $state(0);
	let previewType = $state<PDFType>();
	let hasPreview = $state(false);
	let loading = $state(false);
	let canvas = $state<HTMLCanvasElement>();
	let frameWidth = $state(0);
	let error = $state('');
	let controller: AbortController | undefined;
	let timer: ReturnType<typeof setTimeout> | undefined;

	let types = $derived(sortProducts(wizard.design.types));
	let type = $derived(previewType && types.includes(previewType) ? previewType : types[0]);
	let rows = $derived(wizard.selectedRows);
	let index = $derived(Math.min(position, Math.max(0, rows.length - 1)));
	let row = $derived(rows[index]);

	/** Row with the longest printed name – the one most likely to overflow */
	function longestName() {
		const names = resolveTableData(rows, wizard.design.countryNameLanguage);
		let best = 0;
		names.forEach((r, i) => {
			const length = Math.max(r.name.length, r.countryName.length);
			const bestLength = Math.max(names[best].name.length, names[best].countryName.length);
			if (length > bestLength) best = i;
		});
		position = best;
	}

	async function render(params: ReturnType<typeof generationParams>) {
		controller?.abort();
		const current = new AbortController();
		controller = current;
		loading = true;
		error = '';
		try {
			const bytes = await generatePDFInWorker(params, noopReporter, current.signal);
			if (controller !== current || !canvas) return;
			await renderFirstPage(bytes, canvas, Math.max(200, frameWidth - 32));
			hasPreview = true;
		} catch (e) {
			if (e instanceof DOMException && e.name === 'AbortError') return;
			error = e instanceof Error ? e.message : String(e);
		} finally {
			if (controller === current) loading = false;
		}
	}

	// Re-render (debounced) whenever the row or a setting changes
	$effect(() => {
		if (!row || !type) return;
		const params = $state.snapshot(
			generationParams(type, [row], wizard.design, wizard.template, 'single')
		);
		clearTimeout(timer);
		timer = setTimeout(() => render(params), 350);
	});

	onDestroy(() => {
		clearTimeout(timer);
		controller?.abort();
	});
</script>

<div class="border-base-300 bg-base-100 flex flex-col gap-3 border p-4">
	<div class="flex items-center justify-between gap-2">
		<h2 class="dmun-h3 flex items-center gap-2">
			<i class="ph-duotone ph-eye text-primary"></i>
			Live-Vorschau
		</h2>
		{#if loading}<span
				class="loading loading-spinner loading-sm text-primary"
				aria-label="Vorschau wird erstellt"
			></span>{/if}
	</div>

	{#if types.length > 1}
		<div role="tablist" class="tabs tabs-box tabs-sm">
			{#each types as t (t)}
				<button
					role="tab"
					class="tab flex-1"
					class:tab-active={t === type}
					onclick={() => (previewType = t)}
				>
					{productInfo(t).title}
				</button>
			{/each}
		</div>
	{/if}

	<div
		class="bg-base-300/40 relative flex min-h-64 items-center justify-center p-4"
		bind:clientWidth={frameWidth}
	>
		{#if error}
			<div class="alert alert-error"><span>Vorschau fehlgeschlagen: {error}</span></div>
		{:else if !hasPreview}
			<span class="loading loading-dots loading-lg text-primary absolute"></span>
		{/if}
		<div
			role="img"
			aria-label="Vorschau: {row ? rowLabel(row) : ''}"
			class={hasPreview && !error ? '' : 'hidden'}
		>
			<canvas
				bind:this={canvas}
				aria-hidden="true"
				class="max-w-full bg-white transition-opacity {loading ? 'opacity-60' : ''}"
			></canvas>
		</div>
	</div>

	{#if rows.length > 0}
		<div class="flex items-center gap-2">
			<button
				class="btn btn-square btn-ghost btn-sm"
				aria-label="Vorheriges Schild"
				disabled={index === 0}
				onclick={() => (position = index - 1)}
			>
				<i class="ph-duotone ph-caret-left"></i>
			</button>
			<span class="min-w-0 flex-1 truncate text-center text-sm">
				<span class="text-base-content/60 font-mono">{index + 1}/{rows.length}</span>
				{row ? rowLabel(row) : ''}
			</span>
			<button
				class="btn btn-square btn-ghost btn-sm"
				aria-label="Nächstes Schild"
				disabled={index >= rows.length - 1}
				onclick={() => (position = index + 1)}
			>
				<i class="ph-duotone ph-caret-right"></i>
			</button>
		</div>
		<div class="flex flex-wrap justify-center gap-2">
			<button
				class="btn btn-outline btn-xs"
				onclick={longestName}
				title="Zeigt das Schild mit dem längsten Namen – dort wird es am ehesten eng"
			>
				<i class="ph-duotone ph-arrows-out-line-horizontal"></i>
				Längsten Namen zeigen
			</button>
			<button
				class="btn btn-outline btn-xs"
				onclick={() => (position = Math.floor(Math.random() * rows.length))}
			>
				<i class="ph-duotone ph-shuffle"></i>
				Zufälliges Schild
			</button>
		</div>
	{/if}
</div>
