<script lang="ts">
	import type { WizardState } from '$lib/stores/wizard.svelte';
	import { STEPS } from '$lib/ui/sessionStore';

	let { wizard }: { wizard: WizardState } = $props();

	type StepState = 'current' | 'done' | 'open' | 'locked';

	const BUTTON_CLASS: Record<StepState, string> = {
		current: 'bg-primary text-primary-content cursor-default',
		done: 'bg-base-100 cursor-pointer hover:bg-base-200',
		open: 'bg-base-100 cursor-pointer hover:bg-base-200',
		locked: 'bg-base-100 cursor-default opacity-50'
	};
	const NUMBER_CLASS: Record<StepState, string> = {
		current: 'border-primary-content',
		done: 'border-primary bg-primary text-primary-content',
		open: 'border-base-300',
		locked: 'border-base-300'
	};

	let items = $derived.by(() => {
		const currentIndex = STEPS.findIndex((s) => s.id === wizard.step);
		return STEPS.map((step, i) => {
			const enterable = wizard.canEnter(step.id);
			const state: StepState =
				i === currentIndex ? 'current' : i < currentIndex ? 'done' : enterable ? 'open' : 'locked';
			return { ...step, number: i + 1, state, enabled: state !== 'current' && enterable };
		});
	});
</script>

<nav aria-label="Fortschritt" class="w-full max-w-6xl">
	<ol class="border-base-300 grid grid-cols-[2fr_1fr_1fr_1fr] border sm:grid-cols-4">
		{#each items as item (item.id)}
			<li class="border-base-300 [&:not(:first-child)]:border-l">
				<button
					type="button"
					class="flex h-full w-full items-center gap-3 px-3 py-3 text-left transition-opacity sm:px-4 {BUTTON_CLASS[
						item.state
					]}"
					aria-current={item.state === 'current' ? 'step' : undefined}
					disabled={!item.enabled}
					onclick={() => wizard.goTo(item.id)}
				>
					<span
						class="flex h-8 w-8 shrink-0 items-center justify-center border text-sm font-bold {NUMBER_CLASS[
							item.state
						]}"
					>
						{#if item.state === 'done'}
							<i class="ph-duotone ph-check" aria-hidden="true"></i>
						{:else}
							{item.number}
						{/if}
					</span>
					<span class="min-w-0 flex-col sm:flex {item.state === 'current' ? 'flex' : 'hidden'}">
						<span class="text-xs tracking-wider uppercase opacity-70">Schritt {item.number}</span>
						<span class="truncate font-bold">{item.label}</span>
					</span>
					{#if item.state !== 'current'}<span class="sr-only sm:hidden">{item.label}</span>{/if}
				</button>
			</li>
		{/each}
	</ol>
</nav>
