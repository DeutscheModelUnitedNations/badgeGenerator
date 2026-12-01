<script lang="ts">
	import { getWarnings } from '$lib/stores/warnings.svelte';
	import { downloadUrl } from '$lib/ui/format';
	import WarningTable from './WarningTable.svelte';

	interface Props {
		pdfUrl: string;
		downloadFilename: string;
	}

	let { pdfUrl, downloadFilename }: Props = $props();
</script>

{#if getWarnings().length > 0}
	<div class="alert alert-warning !flex w-auto !flex-col !items-center !justify-center">
		<div class="text-center">
			<strong>Warnungen</strong><br />Bei der PDF-Erstellung sind ein paar Warnungen aufgetreten.
			Bitte prüfe sie gründlich.
		</div>
		<WarningTable errors={getWarnings()} />
	</div>
{:else}
	<div class="alert alert-success w-auto">
		<div class="text-center">
			<strong>PDF erfolgreich erstellt!</strong>
		</div>
	</div>
{/if}
<button class="btn btn-primary w-full max-w-lg" onclick={() => downloadUrl(pdfUrl, downloadFilename)}>
	<i class="fa-sharp fa-solid fa-download w-5 h-5"></i>
	PDF herunterladen
</button>
<embed src={pdfUrl} type="application/pdf" class="h-[80vh] w-full bg-white" />
