import { describe, expect, it } from 'vitest';
import * as XLSX from 'xlsx';
import { parsePastedText, parseSpreadsheet } from './spreadsheet';

const encode = (text: string) => new TextEncoder().encode(text).buffer as ArrayBuffer;

describe('parseSpreadsheet', () => {
	it('reads CSV values as text', () => {
		expect(parseSpreadsheet(encode('name,id\nMax,007\n'), 'data.CSV')).toEqual({
			headers: ['name', 'id'],
			rows: [{ name: 'Max', id: '007' }]
		});
	});

	it('reads the first sheet of an xlsx file', () => {
		const book = XLSX.utils.book_new();
		XLSX.utils.book_append_sheet(book, XLSX.utils.json_to_sheet([{ name: 'Erika', id: 7 }]), 'A');
		const bytes: ArrayBuffer = XLSX.write(book, { type: 'array', bookType: 'xlsx' });
		expect(parseSpreadsheet(bytes, 'data.xlsx')).toEqual({
			headers: ['name', 'id'],
			rows: [{ name: 'Erika', id: '7' }]
		});
	});

	it('skips empty header cells and rows, and numbers duplicate headers', () => {
		const csv = 'Name,,Name,Land\nMax,x,M,DE\n,,,\nErika,,,FR\n';
		expect(parseSpreadsheet(encode(csv), 'a.csv')).toEqual({
			headers: ['Name', 'Name (2)', 'Land'],
			rows: [
				{ Name: 'Max', 'Name (2)': 'M', Land: 'DE' },
				{ Name: 'Erika', 'Name (2)': '', Land: 'FR' }
			]
		});
	});

	it('explains a sheet without data rows', () => {
		expect(() => parseSpreadsheet(encode('name\n'), 'a.csv')).toThrow('keine Datenzeilen');
	});

	it('explains files it cannot read', () => {
		expect(() => parseSpreadsheet(new Uint8Array([0x50, 0x4b, 3, 4, 1]).buffer, 'a.xlsx')).toThrow(
			'konnte nicht gelesen werden'
		);
	});
});

describe('parsePastedText', () => {
	it('reads tab separated cells copied from a spreadsheet', () => {
		expect(parsePastedText('Name\tLand\r\nMax\tDE\r\n')).toEqual({
			headers: ['Name', 'Land'],
			rows: [{ Name: 'Max', Land: 'DE' }]
		});
	});

	it('reads semicolon and comma separated text with quotes', () => {
		expect(parsePastedText('Name;Land\nMax;DE').rows).toEqual([{ Name: 'Max', Land: 'DE' }]);
		expect(parsePastedText('Name,Ausschuss\n"Doe, John","Rat ""A"""').rows).toEqual([
			{ Name: 'Doe, John', Ausschuss: 'Rat "A"' }
		]);
	});

	it('needs a header row', () => {
		expect(() => parsePastedText('\t\nMax\tDE')).toThrow('Spaltenüberschriften');
	});

	it('rejects an empty clipboard', () => {
		expect(() => parsePastedText('  ')).toThrow('leer');
	});
});
