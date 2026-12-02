<script lang="ts">
	import type { WizardState } from '$lib/stores/wizard.svelte';
	import { rowsWithAutoCountryName } from '$lib/ui/designSettings';
	import { COUNTRY_NAME_LANGUAGES } from '$lib/ui/languages';
	import { PRODUCTS } from '$lib/ui/products';
	import PlacardTemplateUpload from '../PlacardTemplateUpload.svelte';
	import BrandPicker from './BrandPicker.svelte';
	import LivePreview from './LivePreview.svelte';
	import PrintSettings from './PrintSettings.svelte';
	import ProductPicker from './ProductPicker.svelte';
	import StepHeader from './StepHeader.svelte';
	import StepNav from './StepNav.svelte';

	let { wizard }: { wizard: WizardState } = $props();

	let selectedProducts = $derived(PRODUCTS.filter((p) => wizard.design.types.includes(p.type)));
	let uses = $derived({
		brand: selectedProducts.some((p) => p.usesBrand),
		print: selectedProducts.some((p) => p.usesSheetLayout || p.usesTrimBorder),
		template: selectedProducts.some((p) => p.usesTemplate)
	});
	let autoNames = $derived(rowsWithAutoCountryName(wizard.selectedRows));
	let count = $derived(wizard.selectedRows.length);
	let nextLabel = $derived(
		selectedProducts.length > 1 ? `${selectedProducts.length} PDFs erstellen` : 'PDF erstellen'
	);
</script>

{#snippet section(title: string, icon: string)}
	<legend class="dmun-h2 mb-3 flex items-center gap-2">
		<i class="ph-duotone {icon}"></i>
		{title}
	</legend>
{/snippet}

<StepHeader
	title="Gestalten"
	subtitle="{count} {count === 1
		? 'Schild'
		: 'Schilder'} · Was du hier änderst, siehst du sofort in der Vorschau."
/>

<div class="grid w-full gap-8 lg:grid-cols-[minmax(0,1fr)_24rem]">
	<div class="flex min-w-0 flex-col gap-8">
		<fieldset>
			{@render section('Was soll gedruckt werden?', 'ph-printer')}
			<p class="text-base-content/70 mb-3 text-sm">
				Mehrfachauswahl möglich – alles wird in einem Rutsch erstellt.
			</p>
			<ProductPicker {wizard} />
		</fieldset>

		{#if uses.brand}
			<fieldset>
				{@render section('Konferenz / Branding', 'ph-seal')}
				<BrandPicker {wizard} />
			</fieldset>
		{/if}

		{#if uses.print}
			<fieldset class="flex flex-col gap-4">
				{@render section('Druck', 'ph-scissors')}
				<PrintSettings {wizard} />
			</fieldset>
		{/if}

		{#if uses.template}
			<fieldset>
				{@render section('Länderschild-Vorlage', 'ph-file-pdf')}
				<PlacardTemplateUpload
					bind:template={wizard.template.state}
					bind:mode={wizard.template.mode}
					disabled={false}
				/>
			</fieldset>
		{/if}

		{#if autoNames > 0}
			<fieldset>
				{@render section('Sprache der Ländernamen', 'ph-translate')}
				<p class="text-base-content/70 mb-3 text-sm">
					Bei {autoNames}
					{autoNames === 1 ? 'Schild' : 'Schildern'} ist kein Ländername angegeben – er wird aus dem Ländercode
					in dieser Sprache ergänzt.
				</p>
				<select
					class="select w-full sm:w-64"
					bind:value={wizard.design.countryNameLanguage}
					aria-label="Sprache der Ländernamen"
				>
					{#each COUNTRY_NAME_LANGUAGES as language (language.code)}
						<option value={language.code}>{language.label}</option>
					{/each}
				</select>
			</fieldset>
		{/if}
	</div>

	<aside class="lg:sticky lg:top-4 lg:self-start">
		<LivePreview {wizard} />
	</aside>
</div>

<StepNav
	onBack={() => wizard.goTo('review')}
	onNext={() => wizard.goTo('download')}
	{nextLabel}
	nextIcon="ph-magic-wand"
	nextDisabled={!wizard.canEnter('download')}
/>
