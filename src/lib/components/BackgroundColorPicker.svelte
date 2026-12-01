<script lang="ts">
	interface Props {
		color: string;
	}

	let { color = $bindable() }: Props = $props();

	const presets = ['#ffffff', '#000000', '#1f2937', '#f3f4f6'];
</script>

<!-- Background color -->
<div>
	<label class="text-sm text-base-content/60 block mb-2">Hintergrundfarbe</label>
	<div class="flex items-center gap-2">
		<input
			type="color"
			bind:value={color}
			class="w-10 h-10 cursor-pointer border border-base-300"
		/>
		<input
			type="text"
			bind:value={color}
			class="input input-bordered input-sm flex-1 font-mono uppercase"
			pattern="^#[0-9A-Fa-f]{6}$"
		/>
	</div>
	<!-- Quick color presets -->
	<div class="flex gap-1 mt-2">
		{#each presets as preset}
			<button
				class="w-6 h-6 border border-base-300"
				style="background-color: {preset};"
				onclick={() => (color = preset)}
				title={preset}
			></button>
		{/each}
	</div>
</div>
