<script lang="ts">
	import type { JobStatus } from '$lib/ui/generationJob';

	let { status }: { status: JobStatus } = $props();

	const BADGES: Partial<Record<JobStatus, { label: string; tone: string }>> = {
		done: { label: 'Fertig', tone: 'badge-success' },
		error: { label: 'Fehler', tone: 'badge-error' },
		cancelled: { label: 'Abgebrochen', tone: '' },
		waiting: { label: 'Wartet', tone: '' }
	};

	let badge = $derived(BADGES[status]);
</script>

{#if badge}
	<span class="badge gap-1 {badge.tone}">
		{#if status === 'done'}<i class="ph-duotone ph-check"></i>{/if}
		{badge.label}
	</span>
{/if}
