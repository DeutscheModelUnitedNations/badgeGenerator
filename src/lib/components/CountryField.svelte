<script lang="ts">
	import type { CountryInputMode, SingleEntryForm } from '$lib/ui/singleEntry';

	interface Props {
		form: SingleEntryForm;
		onSearchCountry: () => void;
		onSearchImage: () => void;
	}

	let { form = $bindable(), onSearchCountry, onSearchImage }: Props = $props();

	const inputModes = [
		{ mode: 'country', label: 'Land', icon: 'fa-flag' },
		{ mode: 'image', label: 'Bild', icon: 'fa-image' }
	] as const;

	// Reset country fields when switching input mode
	function switchMode(mode: CountryInputMode) {
		form.countryInputMode = mode;
		form.countryName = '';
		form.countryAlpha2Code = '';
		form.alternativeImage = '';
		form.countryNameOverride = '';
	}
</script>

{#snippet pickerInput(placeholder: string, value: string, onSearch: () => void, extraClass = '')}
	<div class={["flex gap-2", extraClass]}>
		<input type="text" {placeholder} class="input flex-1" {value} readonly />
		<button type="button" class="btn btn-primary" onclick={onSearch}>
			<i class="fa-sharp fa-solid fa-magnifying-glass w-4 h-4"></i>
			Suchen
		</button>
	</div>
{/snippet}

<!-- Country input mode toggle -->
<fieldset class="fieldset w-full">
	<legend class="fieldset-legend">Land *</legend>
	<div role="tablist" class="tabs tabs-box tabs-sm mb-2 w-full">
		{#each inputModes as { mode, label, icon } (mode)}
			<button
				type="button"
				role="tab"
				class="tab flex-1"
				class:tab-active={form.countryInputMode === mode}
				onclick={() => switchMode(mode)}
			>
				<i class="fa-sharp fa-solid {icon} w-3 h-3 mr-1"></i>
				{label}
			</button>
		{/each}
	</div>

	{#if form.countryInputMode === 'country'}
		<!-- Country selection with modal -->
		{@render pickerInput(
			'Land auswählen...',
			form.countryName,
			onSearchCountry,
			'mb-2'
		)}
		<input
			type="text"
			placeholder="Anzeigename überschreiben (optional)"
			class="input w-full"
			bind:value={form.countryNameOverride}
		/>
		<p class="fieldset-label">Optional: Eigenen Namen für das Land angeben</p>
	{:else}
		<!-- Alternative image input -->
		<input
			type="text"
			placeholder="Anzeigename (z.B. Vereinte Nationen)"
			class="input w-full mb-2"
			bind:value={form.countryName}
			required
		/>
		{@render pickerInput('Bild auswählen...', form.alternativeImage, onSearchImage)}
		<p class="fieldset-label">Wähle ein Bild aus der Bilderliste</p>
	{/if}
</fieldset>
