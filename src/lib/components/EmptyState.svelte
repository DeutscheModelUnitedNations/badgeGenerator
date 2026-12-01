<script lang="ts">
	interface Props {
		message: string;
		hint?: string;
	}

	let { message, hint }: Props = $props();
</script>

<div class="text-center py-8 text-base-content/60">
	<p>{message}</p>
	{#if hint}
		<p class="text-sm mt-2">{hint}</p>
	{/if}
</div>
