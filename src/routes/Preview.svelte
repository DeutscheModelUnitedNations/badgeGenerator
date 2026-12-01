<script lang="ts">
	import { persistedState } from 'svelte-persisted-state';
	import Tabs from '$lib/components/Tabs.svelte';
	import LanguageSelector from '$lib/components/LanguageSelector.svelte';
	import PDFPreviewer from '$lib/components/PDFPreviewer.svelte';
	import PlacardTemplateUpload from '$lib/components/PlacardTemplateUpload.svelte';
	import type { Brand, CountryNameLanguage, PDFType, PlacardTemplateMode } from '$lib/types';
	import type { TableSchema } from '$lib/tableSchema';
	import {
		downloadFilename,
		emptyTemplateState,
		placardTemplateOptions
	} from '$lib/ui/placardTemplate';

	interface Props {
		fileData: TableSchema | undefined;
	}

	let { fileData = $bindable() }: Props = $props();

	const typeTabs = [
		{ title: 'Länderschild', value: 'PLACARD', icon: 'ph-duotone ph-signpost' },
		{ title: 'Namensschild Hochkant', value: 'VERTICAL_BADGE', icon: 'ph-duotone ph-identification-badge' },
		{ title: 'Namensschild Quer', value: 'HORIZONTAL_BADGE', icon: 'ph-duotone ph-identification-card' },
		{ title: 'Flagge', value: 'FLAG', icon: 'ph-duotone ph-flag' }
	] as const;

	const brandingTabs = [
		{ title: 'MUN-SH', value: 'MUN-SH', icon: 'ph-duotone ph-tag' },
		{ title: 'MUNBW', value: 'MUNBW', icon: 'ph-duotone ph-tag' },
		{ title: 'DMUN', value: 'DMUN', icon: 'ph-duotone ph-tag' },
		{ title: 'United Nations', value: 'UN', icon: 'ph-duotone ph-globe-hemisphere-west' }
	] as const;

	const trimBorderTabs = [
		{ title: 'Ohne Schnittrand', value: 'HIDE', icon: 'ph-duotone ph-square' },
		{ title: 'Mit Schnittrand', value: 'SHOW', icon: 'ph-duotone ph-crop' }
	] as const;

	// Persisted state for type, brand, trim border, and country name language
	const typeState = persistedState<PDFType>('badge-generator-type', 'PLACARD');
	const brandState = persistedState<Brand>('badge-generator-brand', 'MUN-SH');
	const trimBorderState = persistedState<'SHOW' | 'HIDE'>('badge-generator-trim-border', 'HIDE');
	const countryNameLanguageState = persistedState<CountryNameLanguage>(
		'badge-generator-country-language',
		'deu'
	);

	// Local state that syncs with persisted state (for Tabs binding)
	let type = $state<PDFType>(typeState.current);
	let brand = $state<Brand>(brandState.current);
	let trimBorder = $state<'SHOW' | 'HIDE'>(trimBorderState.current);
	let countryNameLanguage = $state<CountryNameLanguage>(countryNameLanguageState.current);

	// Sync local state changes to persisted state
	$effect(() => {
		typeState.current = type;
	});
	$effect(() => {
		brandState.current = brand;
	});
	$effect(() => {
		trimBorderState.current = trimBorder;
	});
	$effect(() => {
		countryNameLanguageState.current = countryNameLanguage;
	});

	// Template state (non-persisted since PDF needs re-upload each session)
	let template = $state(emptyTemplateState());
	let templateMode = $state<PlacardTemplateMode>('front');

	let loading = $state(false);
</script>

<button class="btn btn-ghost" onclick={() => (fileData = undefined)}>
	<i class="ph-duotone ph-arrow-left w-5 h-5"></i>
	Zurück
</button>
<div class="flex w-full max-w-5xl flex-col gap-4">
	<span class="dmun-stripe"></span>
	<h1 class="text-4xl font-extralight text-base-content sm:text-5xl">Generator</h1>
</div>
<Tabs tabs={typeTabs} bind:activeTab={type} disabled={loading} />
{#if type !== 'FLAG'}
	<Tabs tabs={brandingTabs} bind:activeTab={brand} disabled={loading} />
{/if}
{#if type !== 'PLACARD'}
	<Tabs tabs={trimBorderTabs} bind:activeTab={trimBorder} disabled={loading} />
{/if}

<LanguageSelector bind:language={countryNameLanguage} disabled={loading} />

{#if type === 'PLACARD'}
	<PlacardTemplateUpload
		bind:template
		bind:mode={templateMode}
		disabled={loading}
	/>
{/if}

<div class="w-full max-w-5xl">
	<PDFPreviewer
		fileData={fileData ?? []}
		{type}
		{brand}
		showTrimBorder={trimBorder === 'SHOW'}
		{countryNameLanguage}
		placardTemplate={placardTemplateOptions(type, template, templateMode)}
		downloadFilename={downloadFilename(type)}
		bind:loading
	/>
</div>
