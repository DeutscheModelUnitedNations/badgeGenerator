import { describe, expect, it, vi } from 'vitest';
import {
	getGenerationPhase,
	getGenerationProgressPercent,
	getGenerationProgressText,
	resetGenerationProgress,
	setGenerationPhase,
	setGenerationProgress
} from './progress.svelte';
import { addWarning, getWarnings, resetWarnings } from './warnings.svelte';
import { WarningType } from '$lib/generationEvents';

describe('progress store', () => {
	it('tracks pages and phase', () => {
		resetGenerationProgress(0);
		expect(getGenerationProgressPercent()).toBe(0);
		setGenerationProgress(4, 1);
		expect(getGenerationProgressText()).toBe('1/4');
		expect(getGenerationProgressPercent()).toBe(25);
		setGenerationPhase('saving');
		expect(getGenerationPhase()).toBe('saving');

		resetGenerationProgress();
		expect(getGenerationProgressText()).toBe('0/4');
		expect(getGenerationPhase()).toBe('pages');
		resetGenerationProgress(10);
		expect(getGenerationProgressText()).toBe('0/10');
	});
});

describe('warnings store', () => {
	it('collects and resets warnings', () => {
		vi.spyOn(console, 'log').mockImplementation(() => {});
		const warning = { type: WarningType.SUPERSET, message: 'zu lang', path: ['0', 'name'] };
		addWarning(warning);
		expect(getWarnings()).toEqual([warning]);
		resetWarnings();
		expect(getWarnings()).toEqual([]);
	});
});
