<script lang="ts">
	interface Props {
		onBack?: () => void;
		backLabel?: string;
		onNext?: () => void;
		nextLabel?: string;
		nextIcon?: string;
		nextDisabled?: boolean;
		/** Why "next" is disabled */
		hint?: string;
	}

	let {
		onBack,
		backLabel = 'Zurück',
		onNext,
		nextLabel = 'Weiter',
		nextIcon = 'ph-arrow-right',
		nextDisabled = false,
		hint
	}: Props = $props();
</script>

<div
	class="border-base-300 bg-base-100/95 sticky bottom-0 z-20 -mx-6 flex w-[calc(100%+3rem)] flex-col gap-2 border-t px-6 py-4 backdrop-blur sm:flex-row sm:items-center sm:justify-between"
>
	<div>
		{#if onBack}
			<button type="button" class="btn btn-ghost" onclick={onBack}>
				<i class="ph-duotone ph-arrow-left"></i>
				{backLabel}
			</button>
		{/if}
	</div>
	<div class="flex flex-col items-stretch gap-2 sm:flex-row sm:items-center">
		{#if hint}<span class="text-base-content/70 text-sm">{hint}</span>{/if}
		{#if onNext}
			<button type="button" class="btn btn-primary" disabled={nextDisabled} onclick={onNext}>
				{nextLabel}
				<i class="ph-duotone {nextIcon}"></i>
			</button>
		{/if}
	</div>
</div>
