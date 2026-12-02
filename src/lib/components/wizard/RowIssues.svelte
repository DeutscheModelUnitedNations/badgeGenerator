<script lang="ts">
	import { fieldLabel } from '$lib/ui/fields';
	import type { RowIssue } from '$lib/ui/rowValidation';

	let { issues, highlighted }: { issues: RowIssue[]; highlighted: boolean } = $props();

	const STYLE = {
		error: { text: 'text-error', icon: 'ph-warning-circle' },
		warning: { text: 'text-warning', icon: 'ph-warning' }
	};
</script>

{#if issues.length > 0}
	<tr class={highlighted ? 'bg-accent/30' : ''}>
		<td></td>
		<td colspan="10" class="pt-0">
			<ul class="flex flex-col gap-1 text-sm">
				{#each issues as issue (issue.field + issue.message)}
					<li class={STYLE[issue.severity].text}>
						<i class="ph-duotone {STYLE[issue.severity].icon}"></i>
						<strong>{fieldLabel(issue.field)}:</strong>
						{issue.message}
					</li>
				{/each}
			</ul>
		</td>
	</tr>
{/if}
