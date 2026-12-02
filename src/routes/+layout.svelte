<script lang="ts">
	import '../app.css';
	import '@phosphor-icons/web/duotone';
	import '@phosphor-icons/web/fill';
	import { page } from '$app/state';
	import Footer from '$lib/components/Footer.svelte';
	import { CDN_ASSETS, cdnUrl } from '$lib/cdn';
	let { children } = $props();
</script>

<!-- Hintergrund dunkel (#1B1837) with white type in both themes -->
<header class="relative overflow-hidden bg-[#1B1837] text-white">
	<!-- Zweig: decorative, bled off the right edge -->
	<img
		src={cdnUrl(CDN_ASSETS.ui.headerZweig)}
		alt=""
		aria-hidden="true"
		class="pointer-events-none absolute -right-24 -bottom-40 h-[24rem] w-auto opacity-60 select-none"
	/>
	<div
		class="relative mx-auto flex w-full max-w-5xl flex-col gap-4 px-6 py-6 sm:flex-row sm:items-center sm:justify-between"
	>
		<a href="/" class="block w-fit" aria-label="Startseite">
			<img
				src={cdnUrl(CDN_ASSETS.ui.headerLogo)}
				alt="Deutsche Model United Nations e.V."
				class="h-24 w-auto"
			/>
		</a>
		<div class="flex flex-col gap-3 sm:items-end sm:pr-40">
			<span class="dmun-stripe"></span>
			<p class="text-sm font-bold tracking-wider uppercase">Schildgenerator</p>
			<nav class="flex gap-1" aria-label="Hauptnavigation">
				<a
					href="/"
					class="btn btn-ghost btn-sm border-0 border-b-2 text-white hover:bg-white/10 {page.url
						.pathname === '/'
						? 'border-accent'
						: 'border-transparent'}"
					aria-current={page.url.pathname === '/' ? 'page' : undefined}
				>
					<i class="ph-duotone ph-identification-card"></i>
					Generator
				</a>
				<a
					href="/img"
					class="btn btn-ghost btn-sm border-0 border-b-2 text-white hover:bg-white/10 {page.url.pathname.startsWith(
						'/img'
					)
						? 'border-accent'
						: 'border-transparent'}"
					aria-current={page.url.pathname.startsWith('/img') ? 'page' : undefined}
				>
					<i class="ph-duotone ph-images"></i>
					Bilderliste
				</a>
			</nav>
		</div>
	</div>
</header>

<main class="bg-base-100 flex min-h-screen w-full flex-col items-center gap-8 px-6 py-10">
	{@render children()}
</main>
<Footer />
