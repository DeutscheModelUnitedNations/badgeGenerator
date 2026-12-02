import { describe, expect, it } from 'vitest';
import { createZip } from './zip';

/** Reads the entries back from the central directory. */
function readZip(zip: Uint8Array) {
	const view = new DataView(zip.buffer, zip.byteOffset, zip.byteLength);
	const end = zip.length - 22;
	expect(view.getUint32(end, true)).toBe(0x06054b50);
	const count = view.getUint16(end + 10, true);
	let offset = view.getUint32(end + 16, true);
	const entries = [];
	for (let i = 0; i < count; i++) {
		expect(view.getUint32(offset, true)).toBe(0x02014b50);
		const crc = view.getUint32(offset + 16, true);
		const size = view.getUint32(offset + 20, true);
		const nameLength = view.getUint16(offset + 28, true);
		const local = view.getUint32(offset + 42, true);
		const name = new TextDecoder().decode(zip.slice(offset + 46, offset + 46 + nameLength));
		const dataStart = local + 30 + view.getUint16(local + 26, true);
		entries.push({
			name,
			crc,
			data: new TextDecoder().decode(zip.slice(dataStart, dataStart + size))
		});
		offset += 46 + nameLength;
	}
	return entries;
}

describe('createZip', () => {
	it('stores the files with names, contents and checksums', () => {
		const zip = createZip(
			[
				{ name: 'Länderschilder.pdf', data: new TextEncoder().encode('hello') },
				{ name: 'b.pdf', data: new TextEncoder().encode('') }
			],
			new Date(2026, 11, 1, 12, 30, 10)
		);
		expect(readZip(zip)).toEqual([
			// CRC-32 of "hello"
			{ name: 'Länderschilder.pdf', crc: 0x3610a686, data: 'hello' },
			{ name: 'b.pdf', crc: 0, data: '' }
		]);
	});
});
