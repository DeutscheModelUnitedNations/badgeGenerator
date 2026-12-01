<script lang="ts">
	import {
		buildSingleEntry,
		canSubmitSingleEntry,
		type SingleEntryForm
	} from '$lib/ui/singleEntry';
	import type { TableRow } from '$lib/tableSchema';
	import CountryField from './CountryField.svelte';
	import CountrySelectModal from './CountrySelectModal.svelte';
	import ImageSelectModal from './ImageSelectModal.svelte';
	import TextField from './TextField.svelte';

	interface Props {
		form: SingleEntryForm;
		onSubmit: (entry: TableRow) => void;
	}

	let { form = $bindable(), onSubmit }: Props = $props();

	let showImageModal = $state(false);
	let showCountryModal = $state(false);

	const mediaConsentOptions = [
		{ value: 'NOT_SET', label: 'Nicht festgelegt' },
		{ value: 'ALLOWED_ALL', label: 'Vollständig erlaubt' },
		{ value: 'PARTIALLY_ALLOWED', label: 'Teilweise erlaubt' },
		{ value: 'NOT_ALLOWED', label: 'Nicht erlaubt' }
	];

	function handleSubmit(e: Event) {
		e.preventDefault();
		const entry = buildSingleEntry(form);
		if (entry) onSubmit(entry);
	}
</script>

<!-- Single entry mode -->
<form class="w-full max-w-lg space-y-4" onsubmit={handleSubmit}>
	<!-- Name (required if no committee) -->
	<TextField
		legend="Name {form.committee ? '' : '*'}"
		placeholder="Max Mustermann"
		bind:value={form.name}
		hint="Name oder Ausschuss muss angegeben werden"
	/>

	<CountryField
		bind:form
		onSearchCountry={() => (showCountryModal = true)}
		onSearchImage={() => (showImageModal = true)}
	/>

	<!-- Committee (required if no name) -->
	<TextField
		legend="Ausschuss {form.name ? '' : '*'}"
		placeholder="z.B. Generalversammlung"
		bind:value={form.committee}
		hint="Wird als Name verwendet, wenn kein Name angegeben ist"
	/>

	<TextField legend="Pronomen" placeholder="z.B. sie/ihr" bind:value={form.pronouns} />
	<TextField legend="ID" placeholder="z.B. 12345" bind:value={form.id} />

	<!-- Media consent status (optional) -->
	<fieldset class="fieldset w-full">
		<legend class="fieldset-legend">Medienfreigabe</legend>
		<select class="select w-full" bind:value={form.mediaConsentStatus}>
			{#each mediaConsentOptions as option (option.value)}
				<option value={option.value}>{option.label}</option>
			{/each}
		</select>
	</fieldset>

	<!-- Submit button -->
	<button type="submit" class="btn btn-primary w-full" disabled={!canSubmitSingleEntry(form)}>
		Schild erstellen
		<i class="fa-sharp fa-solid fa-arrow-right w-4 h-4"></i>
	</button>
</form>

{#if showImageModal}
	<ImageSelectModal
		onSelect={(title) => {
			form.alternativeImage = title;
			showImageModal = false;
		}}
		onClose={() => (showImageModal = false)}
	/>
{/if}

{#if showCountryModal}
	<CountrySelectModal
		onSelect={(code, name) => {
			form.countryAlpha2Code = code;
			form.countryName = name;
			showCountryModal = false;
		}}
		onClose={() => (showCountryModal = false)}
	/>
{/if}
