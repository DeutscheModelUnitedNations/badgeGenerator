<script lang="ts">
	interface Props {
		/** Number of stored images */
		count: number;
	}

	let { count }: Props = $props();
</script>

<!-- Header -->
<div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6">
	<div class="flex items-center gap-3">
		<a href="/" class="btn btn-ghost btn-sm" aria-label="Zurück zur Startseite">
			<i class="fa-sharp fa-solid fa-arrow-left w-5 h-5"></i>
		</a>
		<h1 class="dmun-h1">Bilderliste</h1>
		<span class="badge badge-ghost">{count}</span>
	</div>
</div>

<!-- Info alert -->
<div class="alert mb-6">
	<i class="fa-sharp fa-solid fa-circle-info w-5 h-5 shrink-0"></i>
	<div>
		<p>
			Nutze den Bildnamen in der Spalte <strong>"alternativeImage"</strong> deiner Datentabelle (ohne
			Dateiendung).
		</p>
		<p class="text-sm opacity-70 mt-1">
			Unterstützte Formate: PNG, JPG, JPEG, SVG. Bilder werden auf 1200x900px (4:3) zugeschnitten.
		</p>
	</div>
</div>
