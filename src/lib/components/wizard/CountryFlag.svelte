<script lang="ts">
	import { isValidCountryCode } from '$lib/tableSchema';
	import { flagUrl } from '$lib/ui/countries';

	let { code, hasImage }: { code?: string; hasImage: boolean } = $props();
</script>

<span class="flex h-6 w-8 shrink-0 items-center justify-center bg-base-200">
	{#if code && isValidCountryCode(code)}
		<img src={flagUrl(code)} alt="" class="h-full w-full object-cover" />
	{:else if hasImage}
		<i class="ph-duotone ph-image text-base-content/50"></i>
	{/if}
</span>
