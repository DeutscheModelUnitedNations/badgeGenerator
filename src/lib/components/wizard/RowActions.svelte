<script lang="ts">
	interface Props {
		/** 1-based row number, for the labels */
		row: number;
		onEdit: () => void;
		onDuplicate: () => void;
		onDelete: () => void;
	}

	let { row, onEdit, onDuplicate, onDelete }: Props = $props();
</script>

<div class="flex">
	<button
		class="btn btn-square btn-ghost btn-sm"
		title="Im Formular bearbeiten"
		aria-label="Zeile {row} im Formular bearbeiten"
		onclick={onEdit}
	>
		<i class="ph-duotone ph-pencil-simple"></i>
	</button>
	<button
		class="btn btn-square btn-ghost btn-sm"
		title="Duplizieren"
		aria-label="Zeile {row} duplizieren"
		onclick={onDuplicate}
	>
		<i class="ph-duotone ph-copy"></i>
	</button>
	<button
		class="btn btn-square btn-ghost btn-sm text-error"
		title="Löschen"
		aria-label="Zeile {row} löschen"
		onclick={onDelete}
	>
		<i class="ph-duotone ph-trash"></i>
	</button>
</div>
