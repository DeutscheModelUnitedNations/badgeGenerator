<script lang="ts">
	import type { WizardState } from '$lib/stores/wizard.svelte';
	import type { Brand } from '$lib/types';
	import { CDN_ASSETS, cdnUrl } from '$lib/cdn';
	import { BRANDS } from '$lib/ui/products';
	import ChoiceCard from './ChoiceCard.svelte';

	let { wizard }: { wizard: WizardState } = $props();

	const brandLogo = (brand: Brand) =>
		brand === 'UN' ? '/logo/un-logo.png' : cdnUrl(CDN_ASSETS.brandLogo[brand]);
</script>

<div class="grid grid-cols-2 gap-3 md:grid-cols-4">
	{#each BRANDS as brand (brand.value)}
		<ChoiceCard
			active={wizard.design.brand === brand.value}
			extraClass="flex-col items-center gap-2 text-center"
			title={brand.subtitle}
		>
			<input
				type="radio"
				class="sr-only"
				name="brand"
				value={brand.value}
				bind:group={wizard.design.brand}
			/>
			<img src={brandLogo(brand.value)} alt="" class="h-14 w-full object-contain" />
			<span class="text-sm font-bold">{brand.title}</span>
		</ChoiceCard>
	{/each}
</div>
