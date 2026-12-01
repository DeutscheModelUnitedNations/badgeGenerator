<script lang="ts">
	interface Props {
		/** 0.5 to 2; below 1 the image gets a border, above 1 it is cropped */
		zoom: number;
	}

	let { zoom = $bindable() }: Props = $props();
</script>

<!-- Zoom slider -->
<div>
	<label class="text-sm text-base-content/60 block mb-2">
		Zoom: {Math.round(zoom * 100)}%
	</label>
	<input
		type="range"
		min="0.5"
		max="2"
		step="0.05"
		bind:value={zoom}
		class="range range-primary range-sm w-full"
	/>
	<div class="flex justify-between text-xs text-base-content/50 mt-1">
		<span>50%</span>
		<span>100%</span>
		<span>200%</span>
	</div>
	{#if zoom < 1}
		<p class="text-xs text-base-content/50 mt-2">
			Bild wird mit Rand dargestellt
		</p>
	{:else if zoom > 1}
		<p class="text-xs text-base-content/50 mt-2">
			Bild wird beschnitten (ziehen zum Verschieben)
		</p>
	{/if}
</div>
