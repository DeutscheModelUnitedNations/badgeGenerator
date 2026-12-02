<script lang="ts">
	import type { WizardState } from '$lib/stores/wizard.svelte';
	import { countryDisplayName } from '$lib/ui/countries';
	import { withField } from '$lib/ui/dataset';
	import { fieldLabel, type FieldKey } from '$lib/ui/fields';
	import CountryFlag from './CountryFlag.svelte';
	import MediaConsentSelect from './MediaConsentSelect.svelte';
	import RowActions from './RowActions.svelte';
	import RowIssues from './RowIssues.svelte';

	interface Props {
		wizard: WizardState;
		index: number;
		highlighted: boolean;
		onEdit: () => void;
		onDuplicate: () => void;
		onDelete: () => void;
	}

	let { wizard, index, highlighted, onEdit, onDuplicate, onDelete }: Props = $props();

	let row = $derived(wizard.rows[index]);
	let issues = $derived(wizard.issueMap.get(index) ?? []);
	let code = $derived(row.data.countryAlpha2Code);
	let autoCountryName = $derived(code ? (countryDisplayName(code.toUpperCase()) ?? '') : '');

	function setField(field: FieldKey, value: string) {
		wizard.rows[index].data = withField(wizard.rows[index].data, field, value);
	}

	const fieldIssue = (field: FieldKey) => issues.find((issue) => issue.field === field);

	function issueClass(field: FieldKey): string {
		const severity = fieldIssue(field)?.severity;
		return severity ? `input-${severity}` : '';
	}
</script>

{#snippet textInput(field: FieldKey, width: string, placeholder = '', list?: string)}
	<input
		type="text"
		class="input input-sm {width} {issueClass(field)}"
		value={row.data[field] ?? ''}
		{placeholder}
		{list}
		aria-label="{fieldLabel(field)}, Zeile {index + 1}"
		aria-invalid={fieldIssue(field)?.severity === 'error' ? 'true' : undefined}
		title={fieldIssue(field)?.message}
		oninput={(e) => setField(field, e.currentTarget.value)}
	/>
{/snippet}

<tr
	id="row-{index}"
	class="align-top transition-colors {highlighted ? 'bg-accent/30' : ''} {row.selected
		? ''
		: 'opacity-50'}"
>
	<td>
		<input
			type="checkbox"
			class="checkbox checkbox-sm"
			aria-label="Zeile {index + 1} drucken"
			bind:checked={wizard.rows[index].selected}
		/>
	</td>
	<td class="text-base-content/60 pt-3 font-mono text-xs">{index + 1}</td>
	<td>{@render textInput('name', 'min-w-44')}</td>
	<td>{@render textInput('committee', 'min-w-32')}</td>
	<td>
		<div class="flex items-center gap-2">
			<CountryFlag {code} hasImage={!!row.data.alternativeImage} />
			{@render textInput('countryAlpha2Code', 'w-20 uppercase', 'DE', 'country-codes')}
		</div>
	</td>
	<td>{@render textInput('countryName', 'min-w-40', autoCountryName)}</td>
	<td>{@render textInput('alternativeImage', 'min-w-28', '', 'image-titles')}</td>
	<td>{@render textInput('pronouns', 'min-w-24')}</td>
	<td>{@render textInput('id', 'min-w-24')}</td>
	<td>
		<MediaConsentSelect
			value={row.data.mediaConsentStatus}
			label="Medienfreigabe, Zeile {index + 1}"
			extraClass={issueClass('mediaConsentStatus')}
			onChange={(value) => setField('mediaConsentStatus', value)}
		/>
	</td>
	<td><RowActions row={index + 1} {onEdit} {onDuplicate} {onDelete} /></td>
</tr>
<RowIssues {issues} {highlighted} />
