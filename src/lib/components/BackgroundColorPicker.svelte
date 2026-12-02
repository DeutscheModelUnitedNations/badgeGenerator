<script lang="ts">
	interface Props {
		color: string;
	}

	let { color = $bindable() }: Props = $props();

	const presets = ['#ffffff', '#000000', '#1f2937', '#f3f4f6'];
</script>

<!-- Background color -->
<div>
	<label class="text-base-content/60 mb-2 block text-sm">Hintergrundfarbe</label>
	<div class="flex items-center gap-2">
		<input
			type="color"
			bind:value={color}
			class="border-base-300 h-10 w-10 cursor-pointer border"
		/>
		<input
			type="text"
			bind:value={color}
			class="input input-bordered input-sm flex-1 font-mono uppercase"
			pattern="^#[0-9A-Fa-f]{6}$"
		/>
	</div>
	<!-- Quick color presets -->
	<div class="mt-2 flex gap-1">
		{#each presets as preset (preset)}
			<button
				class="border-base-300 h-6 w-6 border"
				style="background-color: {preset};"
				onclick={() => (color = preset)}
				title={preset}
			></button>
		{/each}
	</div>
</div>
