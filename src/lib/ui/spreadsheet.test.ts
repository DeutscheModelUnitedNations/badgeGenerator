import { describe, expect, it } from 'vitest';
import * as XLSX from 'xlsx';
import { parseSpreadsheet } from './spreadsheet';

describe('parseSpreadsheet', () => {
	it('reads CSV values as text', () => {
		const csv = new TextEncoder().encode('name,id\nMax,007\n');
		expect(parseSpreadsheet(csv.buffer as ArrayBuffer, 'data.CSV')).toEqual([
			{ name: 'Max', id: '007' }
		]);
	});

	it('reads the first sheet of an xlsx file', () => {
		const book = XLSX.utils.book_new();
		XLSX.utils.book_append_sheet(book, XLSX.utils.json_to_sheet([{ name: 'Erika', id: 7 }]), 'A');
		const bytes: ArrayBuffer = XLSX.write(book, { type: 'array', bookType: 'xlsx' });
		expect(parseSpreadsheet(bytes, 'data.xlsx')).toEqual([{ name: 'Erika', id: 7 }]);
	});
});
