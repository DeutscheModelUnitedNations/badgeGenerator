/**
 * Plain (rune-free) types shared between the PDF generators, the Web Worker
 * that runs them and the UI stores. Must not import any Svelte module, so the
 * generators can run inside a worker.
 */

export enum WarningType {
	SUPERSET = 'SUPERSET',
	IMAGE = 'IMAGE',
	TEXT = 'TEXT'
}

export interface Warning {
	type: WarningType;
	message: string;
	details?: string;
	path: string[];
}

/** Callbacks a generator uses to report what it is doing. */
export interface GenerationReporter {
	/** Called after each finished row. */
	progress(current: number, total: number): void;
	/** Called once all pages are drawn and `pdfDoc.save()` starts. */
	saving(): void;
	warning(warning: Warning): void;
}

export const noopReporter: GenerationReporter = {
	progress: () => {},
	saving: () => {},
	warning: () => {}
};
