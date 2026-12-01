<script lang="ts">
	import type { PlacardTemplateMode } from '$lib/types';
	import { emptyTemplateState, loadTemplate, type TemplateState } from '$lib/ui/placardTemplate';
	import Tabs from './Tabs.svelte';

	interface Props {
		template: TemplateState;
		mode: PlacardTemplateMode;
		disabled: boolean;
	}

	let { template = $bindable(), mode = $bindable(), disabled }: Props = $props();

	const modeTabs = [
		{ title: 'Vorderseite', value: 'front', icon: 'fa-sharp fa-solid fa-image' },
		{ title: 'Rückseite', value: 'back', icon: 'fa-sharp fa-solid fa-file' },
		{ title: 'Beides', value: 'both', icon: 'fa-sharp fa-solid fa-copy' }
	] as const;

	const modeDescriptions: Record<PlacardTemplateMode, string> = {
		front:
			'Die erste Seite der Vorlage wird als Hintergrund auf der Vorderseite (untere Hälfte) angezeigt.',
		back: 'Die erste Seite der Vorlage wird nach jedem Länderschild als Rückseite eingefügt (für Duplexdruck).',
		both: 'Seite 1 der Vorlage als Vorderseiten-Hintergrund, Seite 2 als Rückseite.'
	};

	async function handleUpload(event: Event) {
		template = await loadTemplate((event.target as HTMLInputElement).files?.[0]);
		// "Beides" needs two pages
		if (template.file && mode === 'both' && template.pageCount < 2) mode = 'front';
	}
</script>

<div class="w-full max-w-5xl mt-4 bg-base-200 p-6">
	<h3 class="dmun-h3 mb-2">Vorlage (optional)</h3>
	<p class="text-sm text-base-content/70 mb-3">
		Lade eine PDF-Vorlage hoch, die als Hintergrund oder Rückseite verwendet wird.
	</p>

	<div class="flex flex-col gap-3">
		<div class="flex items-center gap-2">
			<input
				type="file"
				accept="application/pdf"
				class="file-input file-input-bordered file-input-sm w-full"
				onchange={handleUpload}
				{disabled}
			/>
			{#if template.file}
				<button
					class="btn btn-ghost btn-sm"
					onclick={() => (template = emptyTemplateState())}
					{disabled}
					aria-label="Vorlage entfernen"
				>
					<i class="fa-sharp fa-solid fa-xmark"></i>
				</button>
			{/if}
		</div>

		{#if template.error}
			<div class="alert alert-error alert-sm">
				<i class="fa-sharp fa-solid fa-circle-exclamation"></i>
				<span>{template.error}</span>
			</div>
		{:else if template.file}
			<div class="alert alert-success alert-sm">
				<i class="fa-sharp fa-solid fa-check-circle"></i>
				<span>Vorlage geladen: {template.file.name} ({template.pageCount}
					{template.pageCount === 1 ? 'Seite' : 'Seiten'})</span>
			</div>

			<Tabs tabs={modeTabs} bind:activeTab={mode} {disabled} />

			<div class="text-sm text-base-content/70">{modeDescriptions[mode]}</div>

			{#if mode === 'both' && template.pageCount < 2}
				<div class="alert alert-warning alert-sm">
					<i class="fa-sharp fa-solid fa-triangle-exclamation"></i>
					<span>Für den Modus „Beides“ wird eine PDF mit mindestens 2 Seiten benötigt.</span>
				</div>
			{/if}
		{/if}
	</div>
</div>
