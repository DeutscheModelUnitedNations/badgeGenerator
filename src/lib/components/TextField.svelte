<script lang="ts">
	interface Props {
		legend: string;
		placeholder: string;
		value: string;
		hint?: string;
	}

	let { legend, placeholder, value = $bindable(), hint }: Props = $props();
</script>

<fieldset class="fieldset w-full">
	<legend class="fieldset-legend">{legend}</legend>
	<input type="text" {placeholder} class="input w-full" bind:value />
	{#if hint}
		<p class="fieldset-label">{hint}</p>
	{/if}
</fieldset>
