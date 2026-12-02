import * as XLSX from 'xlsx';
import type { RawSheet } from './columnMapping';

/** Unique, trimmed header names with the index of their column (empty headers are skipped). */
function headerColumns(headerRow: unknown[]): { header: string; index: number }[] {
	const seen = new Map<string, number>();
	return headerRow
		.map((cell, index) => ({ header: String(cell ?? '').trim(), index }))
		.filter(({ header }) => header !== '')
		.map(({ header, index }) => {
			const count = (seen.get(header) ?? 0) + 1;
			seen.set(header, count);
			return { header: count > 1 ? `${header} (${count})` : header, index };
		});
}

/** First row = headers, the rest = data; fully empty rows are dropped. */
function matrixToRaw(matrix: unknown[][]): RawSheet {
	const [headerRow = [], ...body] = matrix;
	const columns = headerColumns(headerRow);
	if (columns.length === 0) {
		throw new Error('Die erste Zeile muss die Spaltenüberschriften enthalten.');
	}
	const rows = body
		.map((cells) =>
			Object.fromEntries(columns.map(({ header, index }) => [header, String(cells[index] ?? '')]))
		)
		.filter((row) => Object.values(row).some((v) => v.trim() !== ''));
	if (rows.length === 0) throw new Error('Die Tabelle enthält keine Datenzeilen.');
	return { headers: columns.map((c) => c.header), rows };
}

function sheetToRaw(workbook: XLSX.WorkBook): RawSheet {
	const sheet = workbook.Sheets[workbook.SheetNames[0]];
	if (!sheet) throw new Error('Die Datei enthält keine Tabelle.');
	return matrixToRaw(
		XLSX.utils.sheet_to_json<unknown[]>(sheet, {
			header: 1,
			raw: false,
			defval: '',
			blankrows: false
		})
	);
}

/** Header row and data rows of the first sheet of an .xlsx, .xls or .csv file, all as text. */
export function parseSpreadsheet(buffer: ArrayBuffer, filename: string): RawSheet {
	let workbook: XLSX.WorkBook;
	try {
		workbook = /\.(csv|tsv|txt)$/i.test(filename)
			? XLSX.read(new TextDecoder().decode(buffer), { type: 'string', raw: true })
			: XLSX.read(buffer, { type: 'array' });
	} catch {
		throw new Error('Die Datei konnte nicht gelesen werden. Erlaubt sind .xlsx, .xls und .csv.');
	}
	return sheetToRaw(workbook);
}

/** Cells copied from Excel, Numbers or Google Sheets (tab separated), or pasted CSV. */
export function parsePastedText(text: string): RawSheet {
	if (!text.trim()) throw new Error('Die Zwischenablage ist leer.');
	const delimiter = text.includes('\t')
		? '\t'
		: text.includes(';') && !text.includes(',')
			? ';'
			: ',';
	const lines = text.replace(/\r\n?/g, '\n').split('\n');
	return matrixToRaw(lines.map((line) => splitLine(line, delimiter)));
}

/** Splits one line, honouring double quotes ("a, b" stays one cell). */
function splitLine(line: string, delimiter: string): string[] {
	const cells: string[] = [];
	let current = '';
	let quoted = false;
	for (let i = 0; i < line.length; i++) {
		const char = line[i];
		if (char === '"' && quoted && line[i + 1] === '"') {
			current += '"';
			i++;
		} else if (char === '"') {
			quoted = !quoted;
		} else if (char === delimiter && !quoted) {
			cells.push(current);
			current = '';
		} else {
			current += char;
		}
	}
	cells.push(current);
	return cells;
}
