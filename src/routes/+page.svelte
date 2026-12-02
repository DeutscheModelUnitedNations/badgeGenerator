<script lang="ts">
	import { onMount } from 'svelte';
	import type { PageData } from './$types';
	import { WizardState } from '$lib/stores/wizard.svelte';
	import { loadDesign, saveDesign } from '$lib/ui/designSettings';
	import { loadSession, saveSession } from '$lib/ui/sessionStore';
	import {
		applySingleEntryParams,
		buildSingleEntry,
		emptySingleEntryForm
	} from '$lib/ui/singleEntry';
	import DataStep from '$lib/components/wizard/DataStep.svelte';
	import DesignStep from '$lib/components/wizard/DesignStep.svelte';
	import DownloadStep from '$lib/components/wizard/DownloadStep.svelte';
	import ReviewStep from '$lib/components/wizard/ReviewStep.svelte';
	import Stepper from '$lib/components/wizard/Stepper.svelte';

	let { data }: { data: PageData } = $props();

	const wizard = new WizardState();
	let ready = $state(false);
	let fromLink = $state(false);

	const storage = (kind: 'local' | 'session') => {
		try {
			return kind === 'local' ? localStorage : sessionStorage;
		} catch {
			return undefined;
		}
	};

	onMount(() => {
		wizard.design = loadDesign(storage('local'));
		const entry =
			data.sessionData &&
			buildSingleEntry(applySingleEntryParams(emptySingleEntryForm(), data.sessionData));
		if (entry) {
			// A link with prefilled data always starts a fresh dataset
			wizard.load([entry], 'Link');
			fromLink = true;
		} else {
			const session = loadSession(storage('session'));
			if (session) wizard.restore(session);
		}
		ready = true;
	});

	$effect(() => {
		if (ready) saveSession(storage('session'), wizard.snapshot());
	});
	$effect(() => {
		if (ready) saveDesign(storage('local'), $state.snapshot(wizard.design));
	});
</script>

<svelte:head>
	<title>Schildgenerator · DMUN</title>
</svelte:head>

{#if data.tokenError}
	<div class="alert alert-warning w-full max-w-6xl" role="alert">
		<i class="ph-duotone ph-warning"></i>
		<span>
			{#if data.tokenError === 'expired'}
				Der Link ist abgelaufen. Bitte fordere einen neuen Link an.
			{:else if data.tokenError === 'not_found'}
				Der Link ist ungültig.
			{:else}
				Ein Fehler ist aufgetreten.
			{/if}
		</span>
	</div>
{/if}

<Stepper {wizard} />

{#if fromLink && wizard.step === 'review'}
	<div class="alert alert-info w-full max-w-6xl">
		<i class="ph-duotone ph-link"></i>
		<span>Die Daten aus deinem Link sind übernommen. Prüfe sie kurz und mach dann weiter.</span>
	</div>
{/if}

<div class="flex w-full max-w-6xl flex-col items-center gap-6">
	{#if wizard.step === 'data'}
		<DataStep {wizard} />
	{:else if wizard.step === 'review'}
		<ReviewStep {wizard} />
	{:else if wizard.step === 'design'}
		<DesignStep {wizard} />
	{:else}
		<DownloadStep {wizard} />
	{/if}
</div>
