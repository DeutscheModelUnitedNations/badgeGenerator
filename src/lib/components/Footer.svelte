<script>
	import { configPublic } from '../../config/public';
</script>

<footer class="bg-base-200 text-base-content w-full">
	<div
		class="mx-auto flex w-full max-w-5xl flex-col gap-6 px-6 py-10 text-sm sm:flex-row sm:justify-between"
	>
		<div class="flex flex-col gap-2">
			<span class="dmun-stripe"></span>
			<p class="font-bold">Deutsche Model United Nations e.V.</p>
			<p>
				Copyright © 2024–{new Date().getFullYear()}
				<a href="https://github.com/deutschemodelunitednations" class="link link-hover">
					<i class="ph-fill ph-github-logo"></i> Deutsche Model United Nations e.V.
				</a>
				|
				<a href="https://github.com/strehk" class="link link-hover">
					<i class="ph-fill ph-github-logo"></i> Tade Strehk
				</a>
			</p>
			<p>In Deutschland entwickelt</p>
		</div>
		<div class="flex flex-col gap-2 sm:items-end">
			<a href="/" class="link link-hover">Startseite</a>
			<a href="https://dmun.de/impressum" class="link link-hover">Impressum | Datenschutz</a>
			<p class="text-base-content/70 mt-2 font-mono text-xs">
				Version: {configPublic.PUBLIC_VERSION ?? 'dev'} | SHA: {configPublic.PUBLIC_SHA ?? 'n/a'}
			</p>
		</div>
	</div>
</footer>
