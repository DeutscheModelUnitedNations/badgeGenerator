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
<div class="w-full md:w-72 p-4 border-t md:border-t-0 md:border-l border-base-300">
	<h3 class="text-lg font-bold mb-4">Bild bearbeiten</h3>

	<div class="space-y-5">
		<ZoomSlider bind:zoom />

		<BackgroundColorPicker bind:color={backgroundColor} />

		<!-- Reset button -->
		<button class="btn btn-ghost btn-sm w-full" onclick={onReset}>
			<i class="fa-sharp fa-solid fa-rotate-left w-4 h-4"></i>
			Zurücksetzen
		</button>
	</div>

	<!-- Error message -->
	{#if errorMessage}
		<div class="alert alert-error text-sm">
			<i class="fa-sharp fa-solid fa-circle-exclamation w-4 h-4 shrink-0"></i>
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
				<i class="fa-sharp fa-solid fa-floppy-disk w-4 h-4"></i>
				Speichern
			{/if}
		</button>
		<button class="btn btn-ghost btn-block" onclick={onCancel} disabled={isSaving}>
			<i class="fa-sharp fa-solid fa-xmark w-4 h-4"></i>
			Abbrechen
		</button>
	</div>
</div>
