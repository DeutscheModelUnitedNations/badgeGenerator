<script lang="ts">
	import type { WizardState } from '$lib/stores/wizard.svelte';
	import {
		applyMapping,
		guessMapping,
		isExactMapping,
		loadStoredMapping,
		storeMapping,
		type ColumnMapping,
		type RawSheet
	} from '$lib/ui/columnMapping';
	import { parsePastedText, parseSpreadsheet } from '$lib/ui/spreadsheet';
	import { errorMessage } from '$lib/ui/format';
	import CsvTemplateGenerator from '../CsvTemplateGenerator.svelte';
	import ColumnMapper from './ColumnMapper.svelte';
	import RowEditorModal from './RowEditorModal.svelte';
	import SpreadsheetDropZone from './SpreadsheetDropZone.svelte';

	let { wizard }: { wizard: WizardState } = $props();

	let error = $state('');
	let pending = $state<{ sheet: RawSheet; name: string }>();
	let mapping = $state<ColumnMapping>({});
	let showEditor = $state(false);

	const storage = () => (typeof localStorage === 'undefined' ? undefined : localStorage);

	/** Loads a parsed sheet, asking for the column mapping unless it is obvious or remembered. */
	function useSheet(sheet: RawSheet, name: string) {
		error = '';
		const store = storage();
		const remembered = store && loadStoredMapping(store, sheet.headers);
		const guessed = remembered ?? guessMapping(sheet.headers);
		if (isExactMapping(sheet.headers, guessed)) {
			wizard.load(applyMapping(sheet, guessed), name);
			return;
		}
		mapping = guessed;
		pending = { sheet, name };
	}

	function tryParse(parse: () => RawSheet, name: string) {
		try {
			useSheet(parse(), name);
		} catch (e) {
			pending = undefined;
			error = errorMessage(e, 'Die Daten konnten nicht gelesen werden.');
		}
	}

	async function handleFile(file: File) {
		const buffer = await file.arrayBuffer();
		tryParse(() => parseSpreadsheet(buffer, file.name), file.name);
	}

	function handlePaste(text: string) {
		tryParse(() => parsePastedText(text), 'Eingefügte Tabelle');
	}

	function confirmMapping(confirmed: ColumnMapping) {
		if (!pending) return;
		const store = storage();
		if (store) storeMapping(store, pending.sheet.headers, confirmed);
		wizard.load(applyMapping(pending.sheet, confirmed), pending.name);
		pending = undefined;
	}

	async function loadExample() {
		try {
			const response = await fetch('/sample/badges.csv');
			if (!response.ok) throw new Error('Das Beispiel konnte nicht geladen werden.');
			const text = await response.text();
			tryParse(
				() => parseSpreadsheet(new TextEncoder().encode(text).buffer as ArrayBuffer, 'badges.csv'),
				'Beispieldaten'
			);
		} catch (e) {
			error = errorMessage(e);
		}
	}
</script>

<div class="flex w-full flex-col gap-3">
	<span class="dmun-stripe"></span>
	<h1 class="text-base-content text-4xl font-extralight sm:text-5xl">Namens- und Länderschilder</h1>
	<p class="text-base-content/70 max-w-2xl">
		Von der Teilnehmendenliste zum druckfertigen PDF: Daten laden, prüfen, Design wählen,
		herunterladen.
	</p>
</div>

{#if wizard.rows.length > 0 && !pending}
	<div class="alert border-base-300 bg-base-200 w-full border">
		<i class="ph-duotone ph-database text-primary text-2xl"></i>
		<div class="flex flex-col">
			<strong>Aktueller Datensatz: {wizard.sourceName || 'Ohne Namen'}</strong>
			<span class="text-sm">{wizard.rows.length} Zeilen. Eine neue Datei ersetzt ihn.</span>
		</div>
		<button class="btn btn-primary btn-sm" onclick={() => wizard.goTo('review')}>
			Weiterbearbeiten
			<i class="ph-duotone ph-arrow-right"></i>
		</button>
	</div>
{/if}

{#if error}
	<div class="alert alert-error w-full" role="alert">
		<i class="ph-duotone ph-warning-circle text-xl"></i>
		<span>{error}</span>
	</div>
{/if}

{#if pending}
	<ColumnMapper
		sheet={pending.sheet}
		sourceName={pending.name}
		bind:mapping
		onConfirm={confirmMapping}
		onCancel={() => (pending = undefined)}
	/>
{:else}
	<SpreadsheetDropZone onFile={handleFile} onPaste={handlePaste} />

	<div class="grid w-full gap-4 md:grid-cols-2">
		<button
			type="button"
			class="border-base-300 bg-base-100 hover:border-primary flex items-start gap-4 border p-5 text-left transition-colors"
			onclick={() => (showEditor = true)}
		>
			<i class="ph-duotone ph-keyboard text-primary text-3xl"></i>
			<span class="flex flex-col gap-1">
				<span class="font-bold">Einzeln eingeben</span>
				<span class="text-base-content/70 text-sm">
					Für ein Ersatzschild oder eine kurze Liste – weitere Zeilen kannst du danach hinzufügen.
				</span>
			</span>
		</button>
		<button
			type="button"
			class="border-base-300 bg-base-100 hover:border-primary flex items-start gap-4 border p-5 text-left transition-colors"
			onclick={loadExample}
		>
			<i class="ph-duotone ph-flask text-primary text-3xl"></i>
			<span class="flex flex-col gap-1">
				<span class="font-bold">Mit Beispieldaten ausprobieren</span>
				<span class="text-base-content/70 text-sm">
					Lädt drei Beispielzeilen, um den Generator kennenzulernen.
				</span>
			</span>
		</button>
	</div>

	<details class="collapse-arrow border-base-300 bg-base-100 collapse w-full border">
		<summary class="collapse-title font-bold">
			<i class="ph-duotone ph-table text-primary mr-2"></i>
			Vorlage herunterladen
		</summary>
		<div class="collapse-content flex flex-col gap-4">
			<p class="text-base-content/70 text-sm">
				Spaltennamen müssen nicht exakt stimmen – beim Hochladen kannst du sie zuordnen. Eine
				Vorlage hilft trotzdem beim Start.
			</p>
			<a
				href="/sample/badges.csv"
				download="beispiel-schilder.csv"
				class="btn btn-outline btn-sm w-fit"
			>
				<i class="ph-duotone ph-download-simple"></i>
				Beispiel-CSV
			</a>
			<CsvTemplateGenerator />
		</div>
	</details>
{/if}

{#if showEditor}
	<RowEditorModal
		title="Schild eingeben"
		submitLabel="Übernehmen"
		onSave={(row) => {
			showEditor = false;
			wizard.load([row], 'Einzeleingabe');
		}}
		onClose={() => (showEditor = false)}
	/>
{/if}
