<script lang="ts">
	import {
		mappingHints,
		NAME_PARTS,
		unmappedFields,
		type ColumnMapping,
		type ColumnTarget,
		type RawSheet
	} from '$lib/ui/columnMapping';
	import { FIELDS } from '$lib/ui/fields';

	interface Props {
		sheet: RawSheet;
		sourceName: string;
		mapping: ColumnMapping;
		onConfirm: (mapping: ColumnMapping) => void;
		onCancel: () => void;
	}

	let { sheet, sourceName, mapping = $bindable(), onConfirm, onCancel }: Props = $props();

	/** Up to three distinct example values of a column */
	function samples(header: string): string[] {
		const values = sheet.rows.map((r) => r[header]?.trim()).filter((v): v is string => !!v);
		return [...new Set(values)].slice(0, 3);
	}

	/** Assigns a field to a column; a field can only be used once. */
	function assign(header: string, field: ColumnTarget) {
		const next: ColumnMapping = { ...mapping };
		if (field) {
			for (const h of sheet.headers) if (next[h] === field) next[h] = '';
		}
		next[header] = field;
		mapping = next;
	}

	let mappedCount = $derived(Object.values(mapping).filter(Boolean).length);
	let hints = $derived(mappingHints(unmappedFields(mapping)));
</script>

<section
	class="border-base-300 bg-base-100 flex w-full flex-col gap-4 border p-6"
	aria-labelledby="mapping-title"
>
	<div class="flex flex-col gap-1">
		<h2 id="mapping-title" class="dmun-h2">Spalten zuordnen</h2>
		<p class="text-base-content/70 text-sm">
			<strong>{sourceName}</strong> · {sheet.rows.length} Zeilen. Sag uns, welche Spalte was enthält –
			Vorschläge sind schon ausgefüllt. Die Zuordnung wird für Dateien mit denselben Spalten gemerkt.
		</p>
	</div>

	<div class="overflow-x-auto">
		<table class="table">
			<thead>
				<tr>
					<th>Spalte in der Datei</th>
					<th>Beispielwerte</th>
					<th class="w-64">Bedeutung</th>
				</tr>
			</thead>
			<tbody>
				{#each sheet.headers as header (header)}
					<tr class={mapping[header] ? '' : 'opacity-60'}>
						<td class="font-bold">{header}</td>
						<td class="text-base-content/70 text-sm">
							{samples(header).join(' · ') || '(leer)'}
						</td>
						<td>
							<select
								class="select select-sm w-full"
								aria-label="Bedeutung der Spalte {header}"
								value={mapping[header] ?? ''}
								onchange={(e) => assign(header, e.currentTarget.value as ColumnTarget)}
							>
								<option value="">– ignorieren –</option>
								{#each FIELDS as field (field.key)}
									<option value={field.key}>{field.label}</option>
								{/each}
								<optgroup label="Name aus zwei Spalten">
									{#each NAME_PARTS as part (part.key)}
										<option value={part.key}>{part.label}</option>
									{/each}
								</optgroup>
							</select>
						</td>
					</tr>
				{/each}
			</tbody>
		</table>
	</div>

	{#each hints as hint (hint.text)}
		<div class="alert {hint.level === 'warning' ? 'alert-warning' : 'alert-info'}">
			<i class="ph-duotone {hint.level === 'warning' ? 'ph-warning' : 'ph-info'}"></i>
			<span>{hint.text}</span>
		</div>
	{/each}

	<div class="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
		<button type="button" class="btn btn-ghost" onclick={onCancel}>Abbrechen</button>
		<button
			type="button"
			class="btn btn-primary"
			disabled={mappedCount === 0}
			onclick={() => onConfirm(mapping)}
		>
			{sheet.rows.length} Zeilen übernehmen
			<i class="ph-duotone ph-arrow-right"></i>
		</button>
	</div>
</section>
