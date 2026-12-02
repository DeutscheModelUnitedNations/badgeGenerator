<script lang="ts">
	import { MEDIA_CONSENT_OPTIONS } from '$lib/ui/fields';

	interface Props {
		value?: string;
		label: string;
		extraClass: string;
		onChange: (value: string) => void;
	}

	let { value, label, extraClass, onChange }: Props = $props();

	/** An invalid value from the file stays visible until it is corrected */
	let unknown = $derived(
		value && !MEDIA_CONSENT_OPTIONS.some((o) => o.value === value) ? value : undefined
	);
</script>

<select
	class="select select-sm min-w-36 {extraClass}"
	aria-label={label}
	value={value ?? ''}
	onchange={(e) => onChange(e.currentTarget.value)}
>
	<option value="">–</option>
	{#each MEDIA_CONSENT_OPTIONS as option (option.value)}
		<option value={option.value}>{option.label}</option>
	{/each}
	{#if unknown}<option value={unknown}>{unknown}</option>{/if}
</select>
