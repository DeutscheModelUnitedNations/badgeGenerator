import { describe, expect, it } from 'vitest';
import { WarningType } from '$lib/generationEvents';
import { isActive, warningLocation } from './generationJob';

const warning = (path: string[]) => ({ type: WarningType.IMAGE, message: 'm', path });

describe('generation jobs', () => {
	it('maps warnings back to dataset rows', () => {
		expect(warningLocation(warning(['1', 'countryAlpha2Code']), [4, 7])).toEqual({
			row: 7,
			label: 'Zeile 8 · Ländercode'
		});
		expect(warningLocation(warning(['0']), [2])).toEqual({ row: 2, label: 'Zeile 3' });
		expect(warningLocation(warning([]), [2])).toBeUndefined();
		expect(warningLocation(warning(['9']), [2])).toBeUndefined();
	});

	it('knows which jobs are still running', () => {
		const job = (status: Parameters<typeof isActive>[0]['status']) =>
			({ status }) as Parameters<typeof isActive>[0];
		expect(['waiting', 'running', 'saving'].every((s) => isActive(job(s as never)))).toBe(true);
		expect(isActive(job('done'))).toBe(false);
	});
});
