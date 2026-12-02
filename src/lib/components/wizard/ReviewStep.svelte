<script lang="ts">
	import { onMount, tick } from 'svelte';
	import type { WizardState } from '$lib/stores/wizard.svelte';
	import type { TableRow } from '$lib/tableSchema';
	import {
		committees,
		duplicateRow,
		filterRows,
		rowsToCsv,
		toDataRows,
		type DataRow,
		type ReviewFilter
	} from '$lib/ui/dataset';
	import { downloadUrl } from '$lib/ui/format';
	import { fetchImageList } from '$lib/ui/imageApi';
	import ReviewFilters from './ReviewFilters.svelte';
	import ReviewSummary from './ReviewSummary.svelte';
	import ReviewTable from './ReviewTable.svelte';
	import RowEditorModal from './RowEditorModal.svelte';
	import StepHeader from './StepHeader.svelte';
	import StepNav from './StepNav.svelte';

	let { wizard }: { wizard: WizardState } = $props();

	const PAGE_SIZE = 50;

	let filter = $state<ReviewFilter>('all');
	let query = $state('');
	let committee = $state('');
	let page = $state(0);
	/** Row being edited in the form: an index, 'new', or none */
	let editing = $state<number | 'new'>();
	/** Last deleted row, until it can no longer be restored */
	let deleted = $state<{ row: DataRow; index: number }>();
	let deletedTimer: ReturnType<typeof setTimeout> | undefined;
	let highlight = $state<number>();

	let committeeOptions = $derived(committees(wizard.rows));
	let filtered = $derived(
		filterRows(wizard.rows, {
			filter,
			query,
			committee,
			hasIssues: (i) => wizard.issueMap.has(i)
		})
	);
	let pageCount = $derived(Math.max(1, Math.ceil(filtered.length / PAGE_SIZE)));
	let visible = $derived(filtered.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE));

	// Back to the first page whenever the filter changes
	$effect(() => {
		void [filter, query, committee];
		page = 0;
	});
	$effect(() => {
		if (page >= pageCount) page = pageCount - 1;
	});

	onMount(() => {
		if (!wizard.imageTitles) {
			fetchImageList()
				.then((images) => (wizard.imageTitles = new Set(images.map((i) => i.title))))
				.catch(() => {
					// Without the list, image names are just not checked
				});
		}
	});

	/** Shows a row: clears filters, opens its page, scrolls to it and highlights it. */
	async function showRow(index: number) {
		filter = 'all';
		query = '';
		committee = '';
		await tick();
		page = Math.floor(index / PAGE_SIZE);
		highlight = index;
		await tick();
		document
			.getElementById(`row-${index}`)
			?.scrollIntoView?.({ block: 'center', behavior: 'smooth' });
		setTimeout(() => {
			if (highlight === index) highlight = undefined;
		}, 2500);
	}

	$effect(() => {
		const focus = wizard.focusRow;
		if (focus === undefined) return;
		wizard.focusRow = undefined;
		showRow(focus);
	});

	function saveRow(row: TableRow) {
		if (editing === 'new') {
			wizard.rows.push(...toDataRows([row]));
			const index = wizard.rows.length - 1;
			editing = undefined;
			showRow(index);
		} else if (editing !== undefined) {
			wizard.rows[editing].data = row;
			editing = undefined;
		}
	}

	function deleteRow(index: number) {
		const [row] = wizard.rows.splice(index, 1);
		deleted = { row, index };
		clearTimeout(deletedTimer);
		deletedTimer = setTimeout(() => (deleted = undefined), 6000);
	}

	function undoDelete() {
		if (!deleted) return;
		wizard.rows.splice(deleted.index, 0, deleted.row);
		deleted = undefined;
	}

	function exportCsv() {
		const blob = new Blob(['﻿' + rowsToCsv(wizard.rows.map((r) => r.data))], {
			type: 'text/csv;charset=utf-8'
		});
		const url = URL.createObjectURL(blob);
		const base = wizard.sourceName.replace(/\.[^.]+$/, '') || 'schilder';
		downloadUrl(url, `${base}-geprueft.csv`);
		URL.revokeObjectURL(url);
	}

	let nextHint = $derived.by(() => {
		if (wizard.selectedIndices.length === 0) return 'Wähle mindestens eine Zeile aus.';
		const blocking = wizard.blockingRows.length;
		if (blocking > 0) {
			return `${blocking} ausgewählte ${blocking === 1 ? 'Zeile hat' : 'Zeilen haben'} Fehler – korrigieren oder abwählen.`;
		}
		return undefined;
	});
</script>

<StepHeader
	title="Daten prüfen"
	subtitle="{wizard.sourceName} · Tippfehler direkt in der Tabelle korrigieren, Zeilen zum Drucken auswählen."
>
	{#snippet actions()}
		<button class="btn btn-outline btn-sm" onclick={() => (editing = 'new')}>
			<i class="ph-duotone ph-plus"></i>
			Zeile hinzufügen
		</button>
		<button
			class="btn btn-outline btn-sm"
			onclick={exportCsv}
			title="Korrigierte Daten als CSV speichern, z. B. um sie in die Quelle zu übernehmen"
		>
			<i class="ph-duotone ph-file-csv"></i>
			Als CSV speichern
		</button>
	{/snippet}
</StepHeader>

<ReviewSummary {wizard} bind:filter onShowRow={showRow} />

<ReviewFilters
	bind:query
	bind:filter
	bind:committee
	{committeeOptions}
	shown={filtered.length}
	total={wizard.rows.length}
/>

<ReviewTable
	{wizard}
	indices={visible}
	{highlight}
	onEdit={(i) => (editing = i)}
	onDuplicate={(i) => wizard.rows.splice(i + 1, 0, duplicateRow(wizard.rows[i]))}
	onDelete={deleteRow}
/>

{#if pageCount > 1}
	<div class="join">
		<button
			class="join-item btn btn-sm"
			disabled={page === 0}
			onclick={() => page--}
			aria-label="Vorherige Seite"
		>
			<i class="ph-duotone ph-caret-left"></i>
		</button>
		<span class="join-item btn btn-sm pointer-events-none">Seite {page + 1} / {pageCount}</span>
		<button
			class="join-item btn btn-sm"
			disabled={page >= pageCount - 1}
			onclick={() => page++}
			aria-label="Nächste Seite"
		>
			<i class="ph-duotone ph-caret-right"></i>
		</button>
	</div>
{/if}

<StepNav
	onBack={() => wizard.goTo('data')}
	backLabel="Andere Daten"
	onNext={() => wizard.goTo('design')}
	nextLabel="Weiter zur Gestaltung"
	nextDisabled={!wizard.canEnter('design')}
	hint={nextHint ??
		`${wizard.selectedIndices.length} ${wizard.selectedIndices.length === 1 ? 'Schild' : 'Schilder'}`}
/>

{#if editing !== undefined}
	<RowEditorModal
		row={editing === 'new' ? undefined : wizard.rows[editing].data}
		title={editing === 'new' ? 'Zeile hinzufügen' : `Zeile ${editing + 1} bearbeiten`}
		submitLabel={editing === 'new' ? 'Hinzufügen' : 'Speichern'}
		onSave={saveRow}
		onClose={() => (editing = undefined)}
	/>
{/if}

{#if deleted}
	<div class="toast toast-end toast-bottom z-30">
		<div class="alert">
			<span>Zeile {deleted.index + 1} gelöscht.</span>
			<button class="btn btn-primary btn-sm" onclick={undoDelete}>Rückgängig</button>
		</div>
	</div>
{/if}
