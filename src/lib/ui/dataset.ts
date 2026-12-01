import type { TableRow } from '$lib/tableSchema';
import { FIELDS, type FieldKey } from './fields';
import { matchesQuery } from './search';

/** One row of the dataset as edited in the review step. */
export interface DataRow {
	/** Stable key for keyed lists (survives deleting other rows) */
	key: string;
	/** Whether the row is part of the PDF */
	selected: boolean;
	data: TableRow;
}

let nextKey = 0;
const newKey = () => `r${Date.now().toString(36)}-${nextKey++}`;

export function toDataRows(rows: TableRow[]): DataRow[] {
	return rows.map((data) => ({ key: newKey(), selected: true, data: { ...data } }));
}

/** Sets one field; an empty (or blank) value removes it. */
export function withField(data: TableRow, field: FieldKey, value: string): TableRow {
	const next: Record<string, string | undefined> = { ...data };
	const trimmed = field === 'countryAlpha2Code' ? value.trim().toUpperCase() : value;
	if (trimmed.trim() === '') delete next[field];
	else next[field] = trimmed;
	return next as TableRow;
}

export function duplicateRow(row: DataRow): DataRow {
	return { key: newKey(), selected: row.selected, data: { ...row.data } };
}

/** Text a row is found by in the search field. */
function searchText(data: TableRow): string {
	return FIELDS.map((f) => data[f.key] ?? '').join(' ');
}

export function matchesRow(data: TableRow, query: string): boolean {
	return !query.trim() || matchesQuery(searchText(data), query.trim());
}

/** Distinct committees in the dataset, sorted. */
export function committees(rows: DataRow[]): string[] {
	const set = new Set(rows.map((r) => r.data.committee).filter((c): c is string => !!c));
	return [...set].sort((a, b) => a.localeCompare(b, 'de'));
}

/** Escapes a CSV cell (quotes when needed). */
function csvCell(value: string): string {
	return /[",\n\r]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value;
}

/** The dataset as CSV with the canonical headers, so it can be uploaded again as is. */
export function rowsToCsv(rows: TableRow[]): string {
	const used = FIELDS.filter((f) => rows.some((r) => r[f.key]));
	const lines = [
		used.map((f) => f.key).join(','),
		...rows.map((r) => used.map((f) => csvCell(r[f.key] ?? '')).join(','))
	];
	return lines.join('\n') + '\n';
}

/** Short human readable description of a row ("Max Mustermann · DE"). */
export function rowLabel(data: TableRow): string {
	const who = data.name || data.committee || 'Ohne Namen';
	const where = data.countryAlpha2Code || data.countryName || data.alternativeImage;
	return where ? `${who} · ${where}` : who;
}

/** Which rows the review table shows. */
export type ReviewFilter = 'all' | 'issues' | 'selected' | 'unselected';

interface FilterOptions {
	filter: ReviewFilter;
	query: string;
	committee: string;
	/** Rows with errors or warnings */
	hasIssues: (index: number) => boolean;
}

/** Indices of the rows matching the review filters. */
export function filterRows(rows: DataRow[], options: FilterOptions): number[] {
	const { filter, query, committee, hasIssues } = options;
	const matchesFilter: Record<ReviewFilter, (row: DataRow, i: number) => boolean> = {
		all: () => true,
		issues: (_, i) => hasIssues(i),
		selected: (row) => row.selected,
		unselected: (row) => !row.selected
	};
	return rows.flatMap((row, i) => {
		const visible =
			(matchesFilter[filter] ?? matchesFilter.all)(row, i) &&
			(!committee || row.data.committee === committee) &&
			matchesRow(row.data, query);
		return visible ? [i] : [];
	});
}
