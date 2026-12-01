<script lang="ts">
	import type { Snippet } from 'svelte';
	import Modal from './Modal.svelte';

	interface Props {
		title: string;
		placeholder: string;
		query: string;
		onClose: () => void;
		children: Snippet;
	}

	let { title, placeholder, query = $bindable(), onClose, children }: Props = $props();
</script>

<Modal {onClose} panelClass="bg-base-100 max-w-2xl w-full max-h-[80vh] flex flex-col">
	<!-- Header -->
	<div class="p-4 border-b border-base-300 flex justify-between items-center">
		<h3 class="text-lg font-bold">{title}</h3>
		<button class="btn btn-ghost btn-sm btn-square" onclick={onClose} aria-label="Schließen">
			<i class="fa-sharp fa-solid fa-xmark w-5 h-5"></i>
		</button>
	</div>

	<!-- Search input -->
	<div class="p-4 border-b border-base-300">
		<input type="text" class="input input-bordered w-full" {placeholder} bind:value={query} />
	</div>

	<!-- Content -->
	<div class="flex-1 overflow-y-auto p-4">
		{@render children()}
	</div>
</Modal>
