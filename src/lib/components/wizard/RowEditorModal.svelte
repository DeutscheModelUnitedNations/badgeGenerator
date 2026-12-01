<script lang="ts">
	import type { TableRow } from '$lib/tableSchema';
	import { emptySingleEntryForm, singleEntryFormFromRow } from '$lib/ui/singleEntry';
	import Modal from '../Modal.svelte';
	import SingleEntryFormFields from '../SingleEntryFormFields.svelte';

	interface Props {
		/** Row to edit; a new row when undefined */
		row?: TableRow;
		title: string;
		submitLabel: string;
		onSave: (row: TableRow) => void;
		onClose: () => void;
	}

	let { row, title, submitLabel, onSave, onClose }: Props = $props();

	// svelte-ignore state_referenced_locally
	let form = $state(row ? singleEntryFormFromRow(row) : emptySingleEntryForm());
</script>

<Modal {onClose} panelClass="bg-base-100 w-full max-w-lg max-h-[90vh] overflow-y-auto">
	<div class="flex items-center justify-between border-b border-base-300 p-4">
		<h2 class="dmun-h2">{title}</h2>
		<button class="btn btn-square btn-ghost btn-sm" onclick={onClose} aria-label="Schließen">
			<i class="ph-duotone ph-x"></i>
		</button>
	</div>
	<div class="p-4">
		<SingleEntryFormFields bind:form onSubmit={onSave} {submitLabel} />
	</div>
</Modal>
