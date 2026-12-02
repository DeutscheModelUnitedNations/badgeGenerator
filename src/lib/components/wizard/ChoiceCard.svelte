<script lang="ts">
	import type { Snippet } from 'svelte';

	interface Props {
		active: boolean;
		/** Extra classes for the card layout */
		extraClass?: string;
		title?: string;
		children: Snippet;
	}

	let { active, extraClass = '', title, children }: Props = $props();
</script>

<!-- A selectable card; the input inside the snippet makes the whole card clickable -->
<label
	class="flex cursor-pointer border p-4 transition-colors {extraClass}
		{active
		? 'border-primary bg-primary/5 outline-primary outline-1'
		: 'border-base-300 hover:border-primary/60'}"
	{title}
>
	{@render children()}
</label>
