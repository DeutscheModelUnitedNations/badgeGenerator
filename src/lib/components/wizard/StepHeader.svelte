<script lang="ts">
	import type { Snippet } from 'svelte';

	interface Props {
		title: string;
		subtitle?: string;
		actions?: Snippet;
	}

	let { title, subtitle, actions }: Props = $props();
</script>

<div class="flex w-full flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
	<div class="flex flex-col gap-3">
		<span class="dmun-stripe"></span>
		<h1 class="text-base-content text-3xl font-extralight sm:text-4xl">{title}</h1>
		{#if subtitle}<p class="text-base-content/70">{subtitle}</p>{/if}
	</div>
	{#if actions}<div class="flex flex-wrap gap-2">{@render actions()}</div>{/if}
</div>
