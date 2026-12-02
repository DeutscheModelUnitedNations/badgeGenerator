<script lang="ts">
	import type { WizardState } from '$lib/stores/wizard.svelte';
	import { countryOptions } from '$lib/ui/countries';
	import ReviewRow from './ReviewRow.svelte';

	interface Props {
		wizard: WizardState;
		/** Row indices to show */
		indices: number[];
		/** Row to highlight */
		highlight?: number;
		onEdit: (index: number) => void;
		onDuplicate: (index: number) => void;
		onDelete: (index: number) => void;
	}

	let { wizard, indices, highlight, onEdit, onDuplicate, onDelete }: Props = $props();

	let allVisibleSelected = $derived(
		indices.length > 0 && indices.every((i) => wizard.rows[i].selected)
	);
	let someVisibleSelected = $derived(indices.some((i) => wizard.rows[i].selected));

	function toggleVisible() {
		const select = !allVisibleSelected;
		for (const i of indices) wizard.rows[i].selected = select;
	}
</script>

<datalist id="country-codes">
	{#each countryOptions as country (country.code)}
		<option value={country.code}>{country.name}</option>
	{/each}
</datalist>
<datalist id="image-titles">
	{#each [...(wizard.imageTitles ?? [])] as title (title)}
		<option value={title}></option>
	{/each}
</datalist>

<div class="border-base-300 w-full overflow-x-auto border">
	<table class="table-sm table">
		<thead class="bg-base-200">
			<tr>
				<th class="w-8">
					<input
						type="checkbox"
						class="checkbox checkbox-sm"
						aria-label="Alle angezeigten Zeilen auswählen"
						checked={allVisibleSelected}
						indeterminate={someVisibleSelected && !allVisibleSelected}
						onchange={toggleVisible}
					/>
				</th>
				<th class="w-10">#</th>
				<th>Name</th>
				<th>Ausschuss</th>
				<th>Land</th>
				<th>Ländername</th>
				<th>Bild</th>
				<th>Pronomen</th>
				<th>ID</th>
				<th>Medien</th>
				<th class="w-28"><span class="sr-only">Aktionen</span></th>
			</tr>
		</thead>
		<tbody>
			{#each indices as index (wizard.rows[index].key)}
				<ReviewRow
					{wizard}
					{index}
					highlighted={index === highlight}
					onEdit={() => onEdit(index)}
					onDuplicate={() => onDuplicate(index)}
					onDelete={() => onDelete(index)}
				/>
			{:else}
				<tr>
					<td colspan="11" class="text-base-content/60 py-10 text-center">
						Keine Zeilen passen zum Filter.
					</td>
				</tr>
			{/each}
		</tbody>
	</table>
</div>
