<script lang="ts">
	import { countryOptions, filterCountries, flagUrl } from '$lib/ui/countries';
	import EmptyState from './EmptyState.svelte';
	import PickerGrid from './PickerGrid.svelte';
	import SearchModal from './SearchModal.svelte';

	interface Props {
		onSelect: (code: string, name: string) => void;
		onClose: () => void;
	}

	let { onSelect, onClose }: Props = $props();

	let searchQuery = $state('');
	let filteredCountries = $derived(filterCountries(searchQuery, countryOptions));
</script>

<SearchModal title="Land auswählen" placeholder="Land suchen..." bind:query={searchQuery} {onClose}>
	{#if filteredCountries.length === 0}
		<EmptyState message="Keine Länder gefunden." />
	{:else}
		<PickerGrid
			items={filteredCountries}
			src={(country) => flagUrl(country.code)}
			label={(country) => country.name}
			onSelect={(country) => onSelect(country.code, country.name)}
		/>
	{/if}
</SearchModal>
