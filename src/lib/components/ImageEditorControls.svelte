<script lang="ts">
	import BackgroundColorPicker from './BackgroundColorPicker.svelte';
	import ZoomSlider from './ZoomSlider.svelte';

	interface Props {
		zoom: number;
		backgroundColor: string;
		isSaving: boolean;
		errorMessage: string;
		onReset: () => void;
		onSave: () => void;
		onCancel: () => void;
	}

	let {
		zoom = $bindable(),
		backgroundColor = $bindable(),
		isSaving,
		errorMessage,
		onReset,
		onSave,
		onCancel
	}: Props = $props();
</script>

<!-- Controls sidebar -->
<div class="border-base-300 w-full border-t p-4 md:w-72 md:border-t-0 md:border-l">
	<h3 class="mb-4 text-lg font-bold">Bild bearbeiten</h3>

	<div class="space-y-5">
		<ZoomSlider bind:zoom />

		<BackgroundColorPicker bind:color={backgroundColor} />

		<!-- Reset button -->
		<button class="btn btn-ghost btn-sm w-full" onclick={onReset}>
			<i class="ph-duotone ph-arrow-counter-clockwise h-4 w-4"></i>
			Zurücksetzen
		</button>
	</div>

	<!-- Error message -->
	{#if errorMessage}
		<div class="alert alert-error text-sm">
			<i class="ph-duotone ph-warning-circle h-4 w-4 shrink-0"></i>
			<span>{errorMessage}</span>
		</div>
	{/if}

	<!-- Action buttons -->
	<div class="mt-6 space-y-2">
		<button class="btn btn-primary btn-block" onclick={onSave} disabled={isSaving}>
			{#if isSaving}
				<span class="loading loading-spinner loading-sm"></span>
				Speichern...
			{:else}
				<i class="ph-duotone ph-floppy-disk h-4 w-4"></i>
				Speichern
			{/if}
		</button>
		<button class="btn btn-ghost btn-block" onclick={onCancel} disabled={isSaving}>
			<i class="ph-duotone ph-x h-4 w-4"></i>
			Abbrechen
		</button>
	</div>
</div>
