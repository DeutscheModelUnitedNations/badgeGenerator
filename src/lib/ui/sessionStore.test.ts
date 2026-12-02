import { describe, expect, it } from 'vitest';
import { loadSession, saveSession } from './sessionStore';

class MemoryStorage {
	items = new Map<string, string>();
	getItem = (key: string) => this.items.get(key) ?? null;
	setItem = (key: string, value: string) => void this.items.set(key, value);
	removeItem = (key: string) => void this.items.delete(key);
}

const rows = [{ key: 'a', selected: true, data: { name: 'Max', countryAlpha2Code: 'DE' } }];

describe('session store', () => {
	it('restores a saved session', () => {
		const storage = new MemoryStorage() as unknown as Storage;
		saveSession(storage, { step: 'design', sourceName: 'liste.csv', rows });
		expect(loadSession(storage)).toEqual({ step: 'design', sourceName: 'liste.csv', rows });
	});

	it('does not resume a generation, and drops unknown steps', () => {
		const storage = new MemoryStorage() as unknown as Storage;
		saveSession(storage, { step: 'download', sourceName: '', rows });
		expect(loadSession(storage)?.step).toBe('design');
		storage.setItem('badge-generator-session', JSON.stringify({ step: 'x', rows }));
		expect(loadSession(storage)).toMatchObject({ step: 'data', sourceName: '' });
	});

	it('forgets an empty dataset and ignores broken data', () => {
		const storage = new MemoryStorage() as unknown as Storage;
		saveSession(storage, { step: 'review', sourceName: 'x', rows });
		saveSession(storage, { step: 'data', sourceName: '', rows: [] });
		expect(loadSession(storage)).toBeUndefined();
		storage.setItem('badge-generator-session', '{"rows":[{"key":1}]}');
		expect(loadSession(storage)).toBeUndefined();
		storage.setItem('badge-generator-session', 'nope');
		expect(loadSession(storage)).toBeUndefined();
		expect(loadSession(undefined)).toBeUndefined();
		expect(() =>
			saveSession(
				{
					setItem: () => {
						throw new Error('full');
					}
				} as unknown as Storage,
				{ step: 'data', sourceName: '', rows }
			)
		).not.toThrow();
	});
});
