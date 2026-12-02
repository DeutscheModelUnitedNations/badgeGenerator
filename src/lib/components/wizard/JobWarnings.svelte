<script lang="ts">
	import type { Warning } from '$lib/generationEvents';
	import { warningLocation } from '$lib/ui/generationJob';

	interface Props {
		warnings: Warning[];
		rowIndices: number[];
		onShowRow: (row: number) => void;
	}

	let { warnings, rowIndices, onShowRow }: Props = $props();

	const MAX_WARNINGS = 8;
</script>

{#if warnings.length > 0}
	<details class="border-warning/60 bg-warning/10 border p-3" open={warnings.length <= 3}>
		<summary class="cursor-pointer font-bold">
			<i class="ph-duotone ph-warning"></i>
			{warnings.length}
			{warnings.length === 1 ? 'Hinweis' : 'Hinweise'} – bitte prüfen
		</summary>
		<ul class="mt-2 flex flex-col gap-1 text-sm">
			{#each warnings.slice(0, MAX_WARNINGS) as warning, i (i)}
				{@const location = warningLocation(warning, rowIndices)}
				<li>
					{#if location}
						<button class="link" onclick={() => onShowRow(location.row)}>{location.label}:</button>
					{/if}
					{warning.message}
					{#if warning.details}<span class="text-base-content/70">„{warning.details}“</span>{/if}
				</li>
			{/each}
			{#if warnings.length > MAX_WARNINGS}
				<li>… und {warnings.length - MAX_WARNINGS} weitere.</li>
			{/if}
		</ul>
	</details>
{/if}
