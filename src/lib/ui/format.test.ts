import { describe, expect, it } from 'vitest';
import { errorMessage, formatDate, formatFileSize } from './format';

describe('formatFileSize', () => {
	it.each([
		[undefined, '-'],
		[0, '-'],
		[512, '512 B'],
		[2048, '2.0 KB'],
		[3 * 1024 * 1024, '3.0 MB']
	])('%s -> %s', (bytes, expected) => {
		expect(formatFileSize(bytes)).toBe(expected);
	});
});

describe('formatDate', () => {
	it('returns a dash without a date', () => {
		expect(formatDate(undefined)).toBe('-');
	});

	it('formats as German date', () => {
		expect(formatDate('2024-03-05T10:20:00')).toBe('05.03.2024');
	});

	it('adds the time on request', () => {
		expect(formatDate('2024-03-05T10:20:00', true)).toBe('05.03.2024, 10:20');
	});
});

describe('errorMessage', () => {
	it('uses the message of an Error', () => {
		expect(errorMessage(new Error('kaputt'))).toBe('kaputt');
	});

	it('falls back for other values', () => {
		expect(errorMessage('x')).toBe('Ein Fehler ist aufgetreten');
		expect(errorMessage(42, 'anders')).toBe('anders');
	});
});
