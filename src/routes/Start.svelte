<script lang="ts">
	import { onMount } from 'svelte';
	import type { TableSchema } from '$lib/tableSchema';
	import {
		applySingleEntryParams,
		emptySingleEntryForm,
		type SingleEntryParams
	} from '$lib/ui/singleEntry';
	import FileUploadMode from '$lib/components/FileUploadMode.svelte';
	import SingleEntryFormFields from '$lib/components/SingleEntryFormFields.svelte';

	interface Props {
		setFileData: (data: TableSchema) => void;
		initialParams?: SingleEntryParams;
		hasUrlParams?: boolean;
	}

	let { setFileData, initialParams, hasUrlParams }: Props = $props();

	// Mode state: 'file' for file upload, 'single' for single entry
	let mode = $state<'file' | 'single'>('file');

	// Kept here so the entries survive switching between the modes
	let form = $state(emptySingleEntryForm());

	const modeTabs = [
		{ mode: 'file', label: 'Datei-Upload', icon: 'fa-file-arrow-up' },
		{ mode: 'single', label: 'Einzeleingabe', icon: 'fa-keyboard' }
	] as const;

	// Initialize form from session data
	onMount(() => {
		if (hasUrlParams && initialParams) {
			mode = 'single';
			form = applySingleEntryParams(form, initialParams);
		}
	});
</script>

<div class="flex w-full max-w-lg flex-col gap-4">
	<span class="dmun-stripe"></span>
	<h1 class="text-4xl font-extralight text-base-content sm:text-5xl">Namens- und Länderschilder</h1>
</div>

<!-- Mode toggle tabs -->
<div role="tablist" class="tabs tabs-box w-full max-w-lg">
	{#each modeTabs as tab (tab.mode)}
		<button
			role="tab"
			class="tab flex-1"
			class:tab-active={mode === tab.mode}
			onclick={() => (mode = tab.mode)}
		>
			<i class="fa-sharp fa-solid {tab.icon} w-4 h-4 mr-2"></i>
			{tab.label}
		</button>
	{/each}
</div>

{#if mode === 'file'}
	<FileUploadMode {setFileData} />
{:else}
	<SingleEntryFormFields bind:form onSubmit={(entry) => setFileData([entry])} />
{/if}

<div class="divider mx-auto w-full max-w-lg"></div>

<a href="/img" class="btn btn-primary w-full max-w-lg">
	<i class="fa-sharp fa-solid fa-images w-5 h-5"></i>
	Bilderliste
</a>
