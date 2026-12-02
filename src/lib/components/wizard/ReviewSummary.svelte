<script lang="ts">
	import type { WizardState } from '$lib/stores/wizard.svelte';
	import type { ReviewFilter } from '$lib/ui/dataset';
	import { fieldLabel } from '$lib/ui/fields';
	import { hasErrors } from '$lib/ui/rowValidation';

	interface Props {
		wizard: WizardState;
		filter: ReviewFilter;
		onShowRow: (index: number) => void;
	}

	let { wizard, filter = $bindable(), onShowRow }: Props = $props();

	let errors = $derived(wizard.issues.filter((i) => i.severity === 'error'));
	let warningCount = $derived(wizard.issues.length - errors.length);
	let rowsWithErrors = $derived(
		wizard.rows.flatMap((_, i) => (hasErrors(wizard.issueMap.get(i)) ? [i] : []))
	);

	let stats = $derived([
		{
			label: 'Zeilen',
			value: wizard.rows.length,
			icon: 'ph-rows',
			tone: 'text-primary',
			target: 'all'
		},
		{
			label: 'Zum Drucken',
			value: wizard.selectedIndices.length,
			icon: 'ph-printer',
			tone: 'text-primary',
			target: 'selected'
		},
		{
			label: 'Fehler',
			value: errors.length,
			icon: 'ph-warning-circle',
			tone: errors.length ? 'text-error' : 'text-success',
			target: 'issues'
		},
		{
			label: 'Hinweise',
			value: warningCount,
			icon: 'ph-warning',
			tone: warningCount ? 'text-warning' : 'text-success',
			target: 'issues'
		}
	] satisfies { target: ReviewFilter; [key: string]: unknown }[]);

	function deselectErrors() {
		for (const i of rowsWithErrors) wizard.rows[i].selected = false;
	}
</script>

<div class="border-base-300 bg-base-300 grid w-full grid-cols-2 gap-px border sm:grid-cols-4">
	{#each stats as stat (stat.label)}
		<button
			type="button"
			class="bg-base-100 hover:bg-base-200 flex items-center gap-3 p-4 text-left {filter ===
			stat.target
				? 'outline-primary outline-2 -outline-offset-2'
				: ''}"
			onclick={() => (filter = filter === stat.target ? 'all' : stat.target)}
			aria-pressed={filter === stat.target}
		>
			<i class="ph-duotone {stat.icon} text-3xl {stat.tone}"></i>
			<span class="flex flex-col">
				<span class="text-2xl font-bold">{stat.value}</span>
				<span class="text-base-content/70 text-xs tracking-wider uppercase">{stat.label}</span>
			</span>
		</button>
	{/each}
</div>

{#if errors.length > 0}
	<div class="alert alert-error w-full items-start" role="alert">
		<i class="ph-duotone ph-warning-circle text-2xl"></i>
		<div class="flex w-full flex-col gap-2">
			<strong>
				{rowsWithErrors.length}
				{rowsWithErrors.length === 1 ? 'Zeile kann' : 'Zeilen können'} so nicht gedruckt werden.
			</strong>
			<ul class="flex flex-col gap-1 text-sm">
				{#each errors.slice(0, 4) as issue (issue.row + issue.field + issue.message)}
					<li>
						<button class="link text-left" onclick={() => onShowRow(issue.row)}>
							Zeile {issue.row + 1} · {fieldLabel(issue.field)}:
						</button>
						{issue.message}
					</li>
				{/each}
				{#if errors.length > 4}<li>… und {errors.length - 4} weitere.</li>{/if}
			</ul>
			<div class="flex flex-wrap gap-2">
				<button class="btn btn-sm" onclick={() => (filter = 'issues')}>
					Nur betroffene Zeilen zeigen
				</button>
				<button class="btn btn-sm" onclick={deselectErrors}>Fehlerhafte Zeilen abwählen</button>
			</div>
		</div>
	</div>
{:else}
	<div class="alert alert-success w-full">
		<i class="ph-duotone ph-check-circle text-2xl"></i>
		<span>Alles in Ordnung – die Daten können gedruckt werden.</span>
	</div>
{/if}
