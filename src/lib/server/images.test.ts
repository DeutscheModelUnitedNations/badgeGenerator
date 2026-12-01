import { describe, it, expect } from 'vitest';
import { computeCropRegion, validateEditSettings } from './images';

const valid = {
	fitMode: 'cover',
	zoom: 1,
	offsetX: 0,
	offsetY: 0,
	backgroundColor: '#ffffff'
} as const;

describe('validateEditSettings', () => {
	it('accepts valid settings', () => {
		expect(validateEditSettings(valid)).toBeNull();
		expect(
			validateEditSettings({ ...valid, fitMode: 'contain', zoom: 2, offsetX: -100 })
		).toBeNull();
	});

	it.each([
		[{ fitMode: undefined }, 'Invalid fitMode'],
		[{ fitMode: 'stretch' }, 'Invalid fitMode'],
		[{ zoom: 0.4 }, 'Invalid zoom (must be 0.5-2.0)'],
		[{ zoom: '1' }, 'Invalid zoom (must be 0.5-2.0)'],
		[{ offsetX: 101 }, 'Invalid offsetX (must be -100 to 100)'],
		[{ offsetY: -101 }, 'Invalid offsetY (must be -100 to 100)'],
		[{ backgroundColor: '' }, 'Invalid backgroundColor (must be hex color)'],
		[{ backgroundColor: '#fff' }, 'Invalid backgroundColor (must be hex color)']
	])('rejects %o', (change, message) => {
		// eslint-disable-next-line @typescript-eslint/no-explicit-any
		expect(validateEditSettings({ ...valid, ...(change as any) })).toBe(message);
	});
});

describe('computeCropRegion', () => {
	it('crops wide images to 4:3 around the center', () => {
		expect(computeCropRegion(1600, 900, { zoom: 1, offsetX: 0, offsetY: 0 })).toEqual({
			left: 200,
			top: 0,
			width: 1200,
			height: 900
		});
	});

	it('crops tall images to 4:3', () => {
		expect(computeCropRegion(800, 1200, { zoom: 1, offsetX: 0, offsetY: 0 })).toEqual({
			left: 0,
			top: 300,
			width: 800,
			height: 600
		});
	});

	it('zooms in and moves by the offset', () => {
		expect(computeCropRegion(1200, 900, { zoom: 2, offsetX: 100, offsetY: -100 })).toEqual({
			left: 600,
			top: 0,
			width: 600,
			height: 450
		});
	});
});
