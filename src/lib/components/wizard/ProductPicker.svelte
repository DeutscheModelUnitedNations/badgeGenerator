<script lang="ts">
	import type { WizardState } from '$lib/stores/wizard.svelte';
	import type { PDFType } from '$lib/types';
	import { PRODUCTS } from '$lib/ui/products';
	import ChoiceCard from './ChoiceCard.svelte';

	let { wizard }: { wizard: WizardState } = $props();

	/** Adds or removes a product; at least one stays selected. */
	function toggleProduct(type: PDFType) {
		const types = wizard.design.types;
		if (!types.includes(type)) wizard.design.types = [...types, type];
		else if (types.length > 1) wizard.design.types = types.filter((t) => t !== type);
	}
</script>

<div class="grid gap-3 sm:grid-cols-2">
	{#each PRODUCTS as product (product.type)}
		{@const active = wizard.design.types.includes(product.type)}
		<ChoiceCard {active} extraClass="gap-4">
			<input
				type="checkbox"
				class="checkbox checkbox-primary checkbox-sm mt-1"
				checked={active}
				onchange={() => toggleProduct(product.type)}
			/>
			<span class="flex min-w-0 flex-1 flex-col gap-1">
				<span class="font-bold">{product.title}</span>
				<span class="text-base-content/60 text-xs tracking-wider uppercase">{product.format}</span>
				<span class="text-base-content/70 text-sm">{product.description}</span>
			</span>
			<span class="flex h-16 w-16 shrink-0 items-center justify-center" aria-hidden="true">
				<span
					class="flex items-center justify-center border-2 {active
						? 'border-primary text-primary'
						: 'border-base-300 text-base-content/40'}"
					style="aspect-ratio: {product.aspect}; {product.aspect >= 1
						? 'width: 100%'
						: 'height: 100%'}"
				>
					<i class="ph-duotone {product.icon} text-xl"></i>
				</span>
			</span>
		</ChoiceCard>
	{/each}
</div>
