<script lang="ts">
	import { onMount } from 'svelte';
	import { type TableSchema, type TableRow } from '$lib/tableSchema';
	import * as XLSX from 'xlsx';
	import ImageUploader from '$lib/components/ImageUploader.svelte';
	import ImageSelectModal from '$lib/components/ImageSelectModal.svelte';
	import CountrySelectModal from '$lib/components/CountrySelectModal.svelte';
	import WorldCountries from '@deutschemodelunitednations/world-countries';

	interface Props {
		setFileData: (data: TableSchema) => void;
		initialParams?: {
			name?: string;
			countryName?: string;
			countryAlpha2Code?: string;
			alternativeImage?: string;
			committee?: string;
			pronouns?: string;
			id?: string;
			mediaConsentStatus?: string;
		};
		hasUrlParams?: boolean;
	}

	let { setFileData, initialParams, hasUrlParams }: Props = $props();

	// Mode state: 'file' for file upload, 'single' for single entry
	let mode = $state<'file' | 'single'>('file');

	// Form fields for single mode
	let name = $state('');
	let countryName = $state('');
	let countryAlpha2Code = $state('');
	let alternativeImage = $state('');
	let committee = $state('');
	let pronouns = $state('');
	let id = $state('');
	let mediaConsentStatus = $state<'NOT_SET' | 'NOT_ALLOWED' | 'PARTIALLY_ALLOWED' | 'ALLOWED_ALL'>('NOT_SET');

	// Country input mode: 'country' for country selection, 'image' for custom image
	let countryInputMode = $state<'country' | 'image'>('country');

	// Modal visibility state
	let showImageModal = $state(false);
	let showCountryModal = $state(false);

	// Optional override for country display name
	let countryNameOverride = $state('');

	// Country options for dropdown
	const countryOptions = [
		{ name: 'Vereinte Nationen (UN)', code: 'UN' },
		...WorldCountries.map((c) => ({
			name: c.translations.deu?.common ?? c.name.common,
			code: c.cca2
		})).sort((a, b) => a.name.localeCompare(b.name, 'de'))
	];

	// Handle country selection
	function handleCountrySelect(code: string) {
		countryAlpha2Code = code;
		if (code === 'UN') {
			countryName = 'Vereinte Nationen';
		} else {
			const country = WorldCountries.find((c) => c.cca2 === code);
			if (country) {
				countryName = country.translations.deu?.common ?? country.name.common;
			}
		}
	}

	// Reset country fields when switching input mode
	function switchCountryInputMode(newMode: 'country' | 'image') {
		countryInputMode = newMode;
		countryName = '';
		countryAlpha2Code = '';
		alternativeImage = '';
		countryNameOverride = '';
	}

	// Submit handler for single mode
	function submitSingle() {
		// Validate based on mode
		// Require either name OR committee
		if (!name && !committee) return;

		if (countryInputMode === 'image') {
			if (!countryName || !alternativeImage) return;
		} else {
			if (!countryAlpha2Code) return;
		}

		// Use override name if provided, otherwise use the selected country name
		const displayName = countryInputMode === 'country' && countryNameOverride.trim()
			? countryNameOverride.trim()
			: countryName;

		const entry: TableRow = {
			name: name || undefined,
			countryName: displayName || undefined,
			countryAlpha2Code: countryInputMode !== 'image' ? (countryAlpha2Code || undefined) : undefined,
			alternativeImage: countryInputMode === 'image' ? alternativeImage : undefined,
			committee: committee || undefined,
			pronouns: pronouns || undefined,
			id: id || undefined,
			mediaConsentStatus
		};
		setFileData([entry]);
	}

	function parseFileToJson(buffer: ArrayBuffer, filename: string): TableSchema {
		const isCSV = filename.toLowerCase().endsWith('.csv');

		const workbook = isCSV
			? XLSX.read(new TextDecoder().decode(buffer), { type: 'string', raw: true })
			: XLSX.read(buffer, { type: 'array' });

		const firstSheet = workbook.Sheets[workbook.SheetNames[0]];
		return XLSX.utils.sheet_to_json(firstSheet);
	}

	// Header options for CSV template generator
	const headerOptions = [
		{ key: 'name', label: 'Name', description: 'Name der Person (oder Ausschuss wenn leer)', default: true },
		{ key: 'committee', label: 'Ausschuss', description: 'Wird als Name verwendet, wenn kein Name angegeben', default: true },
		{ key: 'countryAlpha2Code', label: 'Ländercode', description: 'ISO 3166-1 Alpha-2 (z.B. "DE") oder "UN"', default: true },
		{ key: 'countryName', label: 'Ländername', description: 'Anzeigename (automatisch aus Code wenn leer)', default: false },
		{ key: 'alternativeImage', label: 'Alternatives Bild', description: 'Bildname aus Bilderliste statt Flagge', default: false },
		{ key: 'pronouns', label: 'Pronomen', description: 'z.B. "sie/ihr", "er/ihm"', default: false },
		{ key: 'id', label: 'ID', description: 'Eindeutige ID für Barcode', default: false },
		{ key: 'mediaConsentStatus', label: 'Medienfreigabe', description: 'ALLOWED_ALL, PARTIALLY_ALLOWED, NOT_ALLOWED, NOT_SET', default: false },
	];

	let selectedHeaders = $state<Set<string>>(new Set(headerOptions.filter(h => h.default).map(h => h.key)));

	function toggleHeader(key: string) {
		if (selectedHeaders.has(key)) {
			selectedHeaders.delete(key);
		} else {
			selectedHeaders.add(key);
		}
		selectedHeaders = new Set(selectedHeaders);
	}

	function downloadTemplate() {
		const headers = headerOptions.filter(h => selectedHeaders.has(h.key)).map(h => h.key);
		const csvContent = headers.join(',') + '\n' + headers.map(() => '').join(',') + '\n';
		const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
		const url = URL.createObjectURL(blob);
		const link = document.createElement('a');
		link.href = url;
		link.download = 'template.csv';
		link.click();
		URL.revokeObjectURL(url);
	}

	// Initialize form from session data
	onMount(() => {
		if (hasUrlParams && initialParams) {
			mode = 'single';
			if (initialParams.name) name = initialParams.name;

			// Handle country or alternative image
			if (initialParams.alternativeImage) {
				countryInputMode = 'image';
				alternativeImage = initialParams.alternativeImage;
				if (initialParams.countryName) countryName = initialParams.countryName;
			} else if (initialParams.countryAlpha2Code) {
				const code = initialParams.countryAlpha2Code.toUpperCase();
				countryAlpha2Code = code;
				handleCountrySelect(code);
				// If a custom country name was provided, use it as override
				if (initialParams.countryName) {
					const defaultName = code === 'UN' ? 'Vereinte Nationen' :
						WorldCountries.find((c) => c.cca2 === code)?.translations.deu?.common ??
						WorldCountries.find((c) => c.cca2 === code)?.name.common;
					if (initialParams.countryName !== defaultName) {
						countryNameOverride = initialParams.countryName;
					}
				}
			}

			if (initialParams.committee) committee = initialParams.committee;
			if (initialParams.pronouns) pronouns = initialParams.pronouns;
			if (initialParams.id) id = initialParams.id;
			if (initialParams.mediaConsentStatus) {
				const mediaValue = initialParams.mediaConsentStatus.toUpperCase();
				if (['NOT_SET', 'NOT_ALLOWED', 'PARTIALLY_ALLOWED', 'ALLOWED_ALL'].includes(mediaValue)) {
					mediaConsentStatus = mediaValue as typeof mediaConsentStatus;
				}
			}
		}
	});
</script>

<div class="flex w-full max-w-lg flex-col gap-4">
	<span class="dmun-stripe"></span>
	<h1 class="text-4xl font-extralight text-base-content sm:text-5xl">Namens- und Länderschilder</h1>
</div>

<!-- Mode toggle tabs -->
<div role="tablist" class="tabs tabs-box w-full max-w-lg">
	<button
		role="tab"
		class="tab flex-1"
		class:tab-active={mode === 'file'}
		onclick={() => (mode = 'file')}
	>
		<i class="fa-sharp fa-solid fa-file-arrow-up w-4 h-4 mr-2"></i>
		Datei-Upload
	</button>
	<button
		role="tab"
		class="tab flex-1"
		class:tab-active={mode === 'single'}
		onclick={() => (mode = 'single')}
	>
		<i class="fa-sharp fa-solid fa-keyboard w-4 h-4 mr-2"></i>
		Einzeleingabe
	</button>
</div>

{#if mode === 'file'}
	<!-- File upload mode -->
	<h2 class="dmun-h2 w-full max-w-lg">Quelldatei (.xlsx oder .csv) hier ablegen</h2>
	<input
		type="file"
		accept=".xlsx,.csv"
		multiple={false}
		class="file-input file-input-primary w-full max-w-lg"
		onchange={(e) => {
			const f = (e.target as HTMLInputElement).files?.[0];
			if (f) {
				const reader = new FileReader();
				reader.onload = (e) => {
					const buffer = e.target?.result as ArrayBuffer;
					setFileData(parseFileToJson(buffer, f.name));
				};
				reader.readAsArrayBuffer(f);
			}
		}}
	/>

	<div class="divider mx-auto w-full max-w-lg"></div>

	<h2 class="dmun-h2 w-full max-w-lg">Vorlagen</h2>
	<div class="join w-full max-w-lg">
		<a href="/sample/badges.csv" download="sample-badges.csv" class="btn btn-primary join-item">
			<i class="fa-sharp fa-solid fa-download w-4 h-4"></i>
			Beispiel CSV
		</a>
	</div>

	<!-- Template generator -->
	<div class="w-full max-w-lg bg-base-200 p-6">
		<h3 class="dmun-h3 mb-2">Leere Vorlage erstellen</h3>
		<p class="text-sm text-base-content/70 mb-3">Wähle die Spalten für deine Vorlage:</p>

		<div class="space-y-2 mb-4">
			{#each headerOptions as header}
				<label class="flex items-start gap-2 cursor-pointer">
					<input
						type="checkbox"
						class="checkbox checkbox-sm mt-0.5"
						checked={selectedHeaders.has(header.key)}
						onchange={() => toggleHeader(header.key)}
					/>
					<div>
						<span class="font-bold">{header.label}</span>
						<span class="text-xs text-base-content/60 block">{header.description}</span>
					</div>
				</label>
			{/each}
		</div>

		<button class="btn btn-primary btn-sm w-full" onclick={downloadTemplate} disabled={selectedHeaders.size === 0}>
			<i class="fa-sharp fa-solid fa-download w-4 h-4"></i>
			Vorlage herunterladen
		</button>
	</div>
{:else}
	<!-- Single entry mode -->
	<form class="w-full max-w-lg space-y-4" onsubmit={(e) => { e.preventDefault(); submitSingle(); }}>
		<!-- Name (required if no committee) -->
		<fieldset class="fieldset w-full">
			<legend class="fieldset-legend">Name {committee ? '' : '*'}</legend>
			<input
				type="text"
				placeholder="Max Mustermann"
				class="input w-full"
				bind:value={name}
			/>
			<p class="fieldset-label">Name oder Ausschuss muss angegeben werden</p>
		</fieldset>

		<!-- Country input mode toggle -->
		<fieldset class="fieldset w-full">
			<legend class="fieldset-legend">Land *</legend>
			<div role="tablist" class="tabs tabs-box tabs-sm mb-2 w-full">
				<button
					type="button"
					role="tab"
					class="tab flex-1"
					class:tab-active={countryInputMode === 'country'}
					onclick={() => switchCountryInputMode('country')}
				>
					<i class="fa-sharp fa-solid fa-flag w-3 h-3 mr-1"></i>
					Land
				</button>
				<button
					type="button"
					role="tab"
					class="tab flex-1"
					class:tab-active={countryInputMode === 'image'}
					onclick={() => switchCountryInputMode('image')}
				>
					<i class="fa-sharp fa-solid fa-image w-3 h-3 mr-1"></i>
					Bild
				</button>
			</div>

			{#if countryInputMode === 'country'}
				<!-- Country selection with modal -->
				<div class="flex gap-2 mb-2">
					<input
						type="text"
						placeholder="Land auswählen..."
						class="input flex-1"
						value={countryName}
						readonly
					/>
					<button type="button" class="btn btn-primary" onclick={() => showCountryModal = true}>
						<i class="fa-sharp fa-solid fa-magnifying-glass w-4 h-4"></i>
						Suchen
					</button>
				</div>
				<input
					type="text"
					placeholder="Anzeigename überschreiben (optional)"
					class="input w-full"
					bind:value={countryNameOverride}
				/>
				<p class="fieldset-label">Optional: Eigenen Namen für das Land angeben</p>
			{:else if countryInputMode === 'image'}
				<!-- Alternative image input -->
				<input
					type="text"
					placeholder="Anzeigename (z.B. Vereinte Nationen)"
					class="input w-full mb-2"
					bind:value={countryName}
					required
				/>
				<div class="flex gap-2">
					<input
						type="text"
						placeholder="Bild auswählen..."
						class="input flex-1"
						value={alternativeImage}
						readonly
					/>
					<button type="button" class="btn btn-primary" onclick={() => showImageModal = true}>
						<i class="fa-sharp fa-solid fa-magnifying-glass w-4 h-4"></i>
						Suchen
					</button>
				</div>
				<p class="fieldset-label">Wähle ein Bild aus der Bilderliste</p>
			{/if}
		</fieldset>

		<!-- Committee (required if no name) -->
		<fieldset class="fieldset w-full">
			<legend class="fieldset-legend">Ausschuss {name ? '' : '*'}</legend>
			<input
				type="text"
				placeholder="z.B. Generalversammlung"
				class="input w-full"
				bind:value={committee}
			/>
			<p class="fieldset-label">Wird als Name verwendet, wenn kein Name angegeben ist</p>
		</fieldset>

		<!-- Pronouns (optional) -->
		<fieldset class="fieldset w-full">
			<legend class="fieldset-legend">Pronomen</legend>
			<input
				type="text"
				placeholder="z.B. sie/ihr"
				class="input w-full"
				bind:value={pronouns}
			/>
		</fieldset>

		<!-- ID (optional) -->
		<fieldset class="fieldset w-full">
			<legend class="fieldset-legend">ID</legend>
			<input
				type="text"
				placeholder="z.B. 12345"
				class="input w-full"
				bind:value={id}
			/>
		</fieldset>

		<!-- Media consent status (optional) -->
		<fieldset class="fieldset w-full">
			<legend class="fieldset-legend">Medienfreigabe</legend>
			<select class="select w-full" bind:value={mediaConsentStatus}>
				<option value="NOT_SET">Nicht festgelegt</option>
				<option value="ALLOWED_ALL">Vollständig erlaubt</option>
				<option value="PARTIALLY_ALLOWED">Teilweise erlaubt</option>
				<option value="NOT_ALLOWED">Nicht erlaubt</option>
			</select>
		</fieldset>

		<!-- Submit button -->
		<button
			type="submit"
			class="btn btn-primary w-full"
			disabled={(!name && !committee) || (countryInputMode === 'image' ? (!countryName || !alternativeImage) : !countryAlpha2Code)}
		>
			Schild erstellen
			<i class="fa-sharp fa-solid fa-arrow-right w-4 h-4"></i>
		</button>
	</form>
{/if}

{#if showImageModal}
	<ImageSelectModal
		onSelect={(title) => {
			alternativeImage = title;
			showImageModal = false;
		}}
		onClose={() => showImageModal = false}
	/>
{/if}

{#if showCountryModal}
	<CountrySelectModal
		onSelect={(code, name) => {
			countryAlpha2Code = code;
			countryName = name;
			showCountryModal = false;
		}}
		onClose={() => showCountryModal = false}
	/>
{/if}

<div class="divider mx-auto w-full max-w-lg"></div>

<a href="/img" class="btn btn-primary w-full max-w-lg">
	<i class="fa-sharp fa-solid fa-images w-5 h-5"></i>
	Bilderliste
</a>
