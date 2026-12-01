<script lang="ts">
	import type { CountryNameLanguage } from '$lib/types';

	interface Props {
		language: CountryNameLanguage;
		disabled: boolean;
	}

	let { language = $bindable(), disabled }: Props = $props();

	// Language options for country names
	const languageOptions: { code: CountryNameLanguage; label: string }[] = [
		{ code: 'deu', label: 'Deutsch' },
		{ code: 'eng', label: 'English' },
		{ code: 'fra', label: 'Français' },
		{ code: 'spa', label: 'Español' },
		{ code: 'ita', label: 'Italiano' },
		{ code: 'pol', label: 'Polski' },
		{ code: 'nld', label: 'Nederlands' },
		{ code: 'rus', label: 'Русский' },
		{ code: 'zho', label: '中文' },
		{ code: 'jpn', label: '日本語' },
		{ code: 'kor', label: '한국어' },
		{ code: 'ara', label: 'العربية' }
	];

	let open = $state(false);
	let currentLabel = $derived(
		languageOptions.find((l) => l.code === language)?.label ?? 'Deutsch'
	);
</script>

<!-- Country name language selector (collapsible) -->
<div class="w-full max-w-5xl mt-4 flex flex-col items-center">
	<button class="btn btn-sm btn-ghost gap-2" onclick={() => (open = !open)} {disabled}>
		<i class="fa-sharp fa-solid fa-language w-4 h-4"></i>
		Ländernamen-Sprache: {currentLabel}
		<i class="fa-sharp fa-solid fa-chevron-{open ? 'up' : 'down'} w-3 h-3"></i>
	</button>

	{#if open}
		<div class="mt-2 bg-base-200 p-4">
			<p class="text-sm text-base-content/70 mb-2">
				Sprache für automatisch generierte Ländernamen (wenn countryName in den Daten fehlt)
			</p>
			<div class="flex flex-wrap gap-2">
				{#each languageOptions as lang}
					<button
						class="btn btn-sm"
						class:btn-primary={language === lang.code}
						class:btn-ghost={language !== lang.code}
						onclick={() => (language = lang.code)}
						{disabled}
					>
						{lang.label}
					</button>
				{/each}
			</div>
		</div>
	{/if}
</div>
