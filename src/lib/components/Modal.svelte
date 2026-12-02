<script lang="ts" module>
	/** Open modals, innermost last: Escape only closes the innermost one. */
	const openModals: symbol[] = [];
</script>

<script lang="ts">
	import { onDestroy, type Snippet } from 'svelte';

	interface Props {
		onClose: () => void;
		/** Classes of the dialog panel */
		panelClass: string;
		children: Snippet;
	}

	let { onClose, panelClass, children }: Props = $props();

	const id = Symbol('modal');
	openModals.push(id);
	onDestroy(() => openModals.splice(openModals.indexOf(id), 1));

	function handleKeydown(e: KeyboardEvent) {
		if (e.key === 'Escape' && openModals.at(-1) === id) onClose();
	}

	function handleBackdropClick(e: MouseEvent) {
		if (e.target === e.currentTarget) onClose();
	}
</script>

<svelte:window onkeydown={handleKeydown} />

<!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
<div
	class="fixed inset-0 z-50 flex items-center justify-center bg-neutral/80 p-4"
	onclick={handleBackdropClick}
	onkeydown={handleKeydown}
	role="dialog"
	aria-modal="true"
	tabindex="-1"
>
	<div class={panelClass}>
		{@render children()}
	</div>
</div>
