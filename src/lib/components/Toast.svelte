<script lang="ts">
	interface Props {
		message: string;
		type: 'success' | 'error';
	}

	let { message, type }: Props = $props();
</script>

{#if message}
	<div class="toast toast-end toast-bottom">
		<div class="alert {type === 'success' ? 'alert-success' : 'alert-error'}">
			<span>{message}</span>
		</div>
	</div>
{/if}
