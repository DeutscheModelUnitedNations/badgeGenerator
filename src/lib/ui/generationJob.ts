import type { Warning } from '$lib/generationEvents';
import type { PDFType } from '$lib/types';
import { fieldLabel, type FieldKey } from './fields';

export type JobStatus = 'waiting' | 'running' | 'saving' | 'done' | 'error' | 'cancelled';

/** One PDF being generated in the download step. */
export interface GenerationJob {
	type: PDFType;
	filename: string;
	status: JobStatus;
	current: number;
	total: number;
	startedAt: number;
	warnings: Warning[];
	error?: string;
	url?: string;
	bytes?: Uint8Array;
}

export const isActive = (job: GenerationJob) =>
	job.status === 'waiting' || job.status === 'running' || job.status === 'saving';

/**
 * Dataset row and label of a generation warning. Warning paths start with the
 * position in the generated rows, which `rowIndices` maps back to the dataset.
 */
export function warningLocation(
	warning: Warning,
	rowIndices: number[]
): { row: number; label: string } | undefined {
	const row = rowIndices[Number(warning.path[0])];
	if (warning.path.length === 0 || row === undefined) return undefined;
	const field = warning.path[1] ? ` · ${fieldLabel(warning.path[1] as FieldKey)}` : '';
	return { row, label: `Zeile ${row + 1}${field}` };
}
