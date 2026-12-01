<script lang="ts">
	import {
		getGenerationPhase,
		getGenerationProgressPercent,
		getGenerationProgressText
	} from '$lib/stores/progress.svelte';

	interface Props {
		onCancel: () => void;
	}

	let { onCancel }: Props = $props();
</script>

<div class="flex flex-col items-center justify-center gap-2">
	<span class="loading loading-dots loading-lg text-primary"></span>
	{#if getGenerationPhase() === 'saving'}
		<progress class="progress progress-primary w-56"></progress>
		<span class="badge">PDF wird zusammengesetzt …</span>
	{:else}
		<progress
			class="progress progress-primary w-56"
			value={getGenerationProgressPercent()}
			max="100"
		></progress>
		<div class="flex items-center justify-center gap-1 font-mono">
			<span class="badge">{getGenerationProgressText()}</span>
			<span class="badge">{getGenerationProgressPercent()}%</span>
		</div>
	{/if}
</div>
<div class="alert alert-info text-center">
	<span>
		<strong>Das PDF wird im Hintergrund erstellt.</strong><br />Je nach Seitenanzahl kann das
		einige Minuten dauern. Die Seite bleibt währenddessen bedienbar.
	</span>
</div>
<button class="btn btn-outline w-full max-w-lg" onclick={onCancel}>
	<i class="fa-sharp fa-solid fa-xmark w-5 h-5"></i>
	Abbrechen
</button>
