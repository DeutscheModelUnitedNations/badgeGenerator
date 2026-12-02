<script lang="ts">
	interface Props {
		message: string;
		hint?: string;
	}

	let { message, hint }: Props = $props();
</script>

<div class="text-base-content/60 py-8 text-center">
	<p>{message}</p>
	{#if hint}
		<p class="mt-2 text-sm">{hint}</p>
	{/if}
</div>
