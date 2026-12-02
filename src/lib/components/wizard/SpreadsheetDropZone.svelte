<script lang="ts">
	interface Props {
		onFile: (file: File) => void;
		onPaste: (text: string) => void;
	}

	let { onFile, onPaste }: Props = $props();

	let isDragging = $state(false);
	let fileInput: HTMLInputElement;

	function handleDrop(e: DragEvent) {
		e.preventDefault();
		isDragging = false;
		const file = e.dataTransfer?.files?.[0];
		if (file) onFile(file);
	}

	function handleSelect(e: Event) {
		const input = e.target as HTMLInputElement;
		const file = input.files?.[0];
		if (file) onFile(file);
		input.value = '';
	}

	/** Cells copied from a spreadsheet can be pasted anywhere on the page. */
	function handleWindowPaste(e: ClipboardEvent) {
		const target = e.target;
		if (
			target instanceof Element &&
			target.closest('input, textarea, select, [contenteditable="true"]')
		) {
			return;
		}
		const file = e.clipboardData?.files?.[0];
		if (file) {
			e.preventDefault();
			onFile(file);
			return;
		}
		const text = e.clipboardData?.getData('text/plain');
		if (text) {
			e.preventDefault();
			onPaste(text);
		}
	}

	async function pasteFromClipboard() {
		try {
			onPaste(await navigator.clipboard.readText());
		} catch {
			onPaste('');
		}
	}
</script>

<svelte:window onpaste={handleWindowPaste} />

<div
	role="button"
	tabindex="0"
	aria-label="Teilnehmendenliste hochladen"
	class="flex w-full cursor-pointer flex-col items-center gap-4 border-2 border-dashed p-10 text-center transition-colors
		{isDragging
		? 'border-primary bg-primary/10'
		: 'border-base-300 bg-base-200/40 hover:border-primary'}"
	ondragenter={(e) => {
		e.preventDefault();
		isDragging = true;
	}}
	ondragover={(e) => e.preventDefault()}
	ondragleave={(e) => {
		e.preventDefault();
		isDragging = false;
	}}
	ondrop={handleDrop}
	onclick={() => fileInput.click()}
	onkeydown={(e) => (e.key === 'Enter' || e.key === ' ') && fileInput.click()}
>
	<input
		bind:this={fileInput}
		type="file"
		accept=".xlsx,.xls,.csv,.tsv,.txt"
		class="hidden"
		onchange={handleSelect}
		data-testid="spreadsheet-input"
	/>
	<i class="ph-duotone ph-file-xls text-primary text-6xl" aria-hidden="true"></i>
	<div>
		<p class="text-lg font-bold">
			{isDragging ? 'Datei loslassen' : 'Teilnehmendenliste hierher ziehen oder klicken'}
		</p>
		<p class="text-base-content/70 text-sm">
			Excel (.xlsx, .xls) oder CSV – die erste Zeile enthält die Spaltennamen
		</p>
	</div>
	<div class="text-base-content/70 flex flex-wrap items-center justify-center gap-2 text-sm">
		<span>oder Zellen aus Excel / Google Sheets kopieren und</span>
		<button
			type="button"
			class="btn btn-outline btn-sm"
			onclick={(e) => {
				e.stopPropagation();
				pasteFromClipboard();
			}}
		>
			<i class="ph-duotone ph-clipboard-text"></i>
			Einfügen
		</button>
		<kbd class="kbd kbd-sm">Strg</kbd>+<kbd class="kbd kbd-sm">V</kbd>
	</div>
</div>
