import { describe, expect, it } from 'vitest';
import { flushSync } from 'svelte';
import { WizardState } from './wizard.svelte';

describe('WizardState', () => {
	it('walks through the steps as far as the data allows', () => {
		const wizard = new WizardState();
		expect(wizard.canEnter('review')).toBe(false);
		wizard.next();
		expect(wizard.step).toBe('data');

		wizard.load([{ name: 'Max', countryAlpha2Code: 'DE' }, { name: 'Ohne Land' }], 'liste.csv');
		expect(wizard.step).toBe('review');
		expect(wizard.blockingRows).toEqual([1]);
		wizard.next();
		expect(wizard.step).toBe('review');

		wizard.rows[1].selected = false;
		flushSync();
		expect(wizard.selectedRows).toEqual([{ name: 'Max', countryAlpha2Code: 'DE' }]);
		wizard.next();
		expect(wizard.step).toBe('design');
		wizard.next();
		wizard.next();
		expect(wizard.step).toBe('download');
		wizard.back();
		expect(wizard.step).toBe('design');

		wizard.design.types = [];
		expect(wizard.canEnter('download')).toBe(false);
	});

	it('shows a row in the review and resets', () => {
		const wizard = new WizardState();
		wizard.load([{ name: 'A', countryAlpha2Code: 'DE' }], 'x');
		wizard.goTo('design');
		wizard.showRow(0);
		expect(wizard.step).toBe('review');
		expect(wizard.focusRow).toBe(0);
		wizard.back();
		expect(wizard.step).toBe('data');
		wizard.back();
		wizard.reset();
		expect(wizard.rows).toEqual([]);
	});

	it('snapshots and restores, falling back to a reachable step', () => {
		const wizard = new WizardState();
		wizard.load([{ name: 'A' }], 'x');
		const restored = new WizardState();
		restored.restore({ ...wizard.snapshot(), step: 'design' });
		expect(restored.step).toBe('review');
		expect(restored.rows).toHaveLength(1);
		const empty = new WizardState();
		empty.restore({ step: 'review', sourceName: '', rows: [] });
		expect(empty.step).toBe('data');
	});
});
