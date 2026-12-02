<script lang="ts">
	import type { WizardState } from '$lib/stores/wizard.svelte';
	import { itemsPerSheetFor, PRODUCTS, type SheetLayout } from '$lib/ui/products';
	import ChoiceCard from './ChoiceCard.svelte';

	let { wizard }: { wizard: WizardState } = $props();

	let selected = $derived(PRODUCTS.filter((p) => wizard.design.types.includes(p.type)));
	let sheetProducts = $derived(selected.filter((p) => p.usesSheetLayout));
	let usesTrim = $derived(selected.some((p) => p.usesTrimBorder));
	let perSheet = $derived(
		sheetProducts.map((p) => `${p.title}: ${itemsPerSheetFor(p.type)} pro Blatt`).join(' · ')
	);

	const LAYOUTS: { value: SheetLayout; title: string; description: string; icon: string }[] = [
		{
			value: 'single',
			title: 'Eine Seite pro Schild',
			description: 'Für Kartendrucker oder vorgestanzte Bögen',
			icon: 'ph-file'
		},
		{
			value: 'a4',
			title: 'Auf A4 anordnen',
			description: 'Mehrere pro Blatt mit Schnittmarken – für normale Drucker',
			icon: 'ph-squares-four'
		}
	];
</script>

{#if sheetProducts.length > 0}
	<div class="grid gap-3 sm:grid-cols-2">
		{#each LAYOUTS as layout (layout.value)}
			<ChoiceCard
				active={wizard.design.sheetLayout === layout.value}
				extraClass="items-start gap-3"
			>
				<input
					type="radio"
					class="radio radio-primary radio-sm mt-1"
					name="layout"
					value={layout.value}
					bind:group={wizard.design.sheetLayout}
				/>
				<span class="flex flex-col gap-1">
					<span class="font-bold"><i class="ph-duotone {layout.icon} mr-1"></i>{layout.title}</span>
					<span class="text-base-content/70 text-sm">{layout.description}</span>
					{#if layout.value === 'a4'}<span class="text-base-content/60 text-xs">
							{perSheet}
						</span>{/if}
				</span>
			</ChoiceCard>
		{/each}
	</div>
{/if}
{#if usesTrim}
	<label class="flex cursor-pointer items-center gap-3">
		<input
			type="checkbox"
			class="toggle toggle-primary toggle-sm"
			bind:checked={wizard.design.showTrimBorder}
		/>
		<span>
			<span class="font-bold">Schnittrand anzeigen</span>
			<span class="text-base-content/70 block text-sm">
				Dünne graue Linie am Rand jedes Schilds als Schneidehilfe.
			</span>
		</span>
	</label>
{/if}
