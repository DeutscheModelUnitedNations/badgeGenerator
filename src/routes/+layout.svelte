<script lang="ts">
	import '../app.css';
	import Footer from '$lib/components/Footer.svelte';
	import { CDN_ASSETS, cdnUrl } from '$lib/cdn';
	let { children } = $props();
</script>

<svelte:head>
	{#each CDN_ASSETS.fontAwesomeCss as css (css)}
		<link rel="stylesheet" href={cdnUrl(css)} />
	{/each}
</svelte:head>

<!-- Hintergrund dunkel (#1B1837) with white type in both themes -->
<header class="relative overflow-hidden bg-[#1B1837] text-white">
	<!-- Zweig: decorative, bled off the right edge -->
	<img
		src={cdnUrl(CDN_ASSETS.ui.headerZweig)}
		alt=""
		aria-hidden="true"
		class="pointer-events-none absolute -right-24 -bottom-40 h-[24rem] w-auto opacity-60 select-none"
	/>
	<div class="relative mx-auto flex w-full max-w-5xl flex-col gap-4 px-6 py-6 sm:flex-row sm:items-center sm:justify-between">
		<a href="/" class="block w-fit" aria-label="Startseite">
			<img
				src={cdnUrl(CDN_ASSETS.ui.headerLogo)}
				alt="Deutsche Model United Nations e.V."
				class="h-24 w-auto"
			/>
		</a>
		<div class="flex flex-col gap-2 sm:items-end sm:pr-40">
			<span class="dmun-stripe"></span>
			<p class="text-sm font-bold tracking-wider uppercase">Schildgenerator</p>
		</div>
	</div>
</header>

<main class="flex min-h-screen w-full flex-col items-center gap-8 bg-base-100 px-6 py-10">
	{@render children()}
</main>
<Footer />
