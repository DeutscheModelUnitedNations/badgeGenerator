import * as XLSX from 'xlsx';
import type { TableSchema } from '$lib/tableSchema';

/** Rows of the first sheet of an .xlsx or .csv file (CSV values are kept as text). */
export function parseSpreadsheet(buffer: ArrayBuffer, filename: string): TableSchema {
	const workbook = filename.toLowerCase().endsWith('.csv')
		? XLSX.read(new TextDecoder().decode(buffer), { type: 'string', raw: true })
		: XLSX.read(buffer, { type: 'array' });
	return XLSX.utils.sheet_to_json(workbook.Sheets[workbook.SheetNames[0]]);
}
