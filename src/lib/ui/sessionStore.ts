import type { TableRow } from '$lib/tableSchema';
import type { DataRow } from './dataset';

/** The steps of the generator, in order. */
export const STEPS = [
	{ id: 'data', label: 'Daten', icon: 'ph-upload-simple' },
	{ id: 'review', label: 'Prüfen', icon: 'ph-list-checks' },
	{ id: 'design', label: 'Gestalten', icon: 'ph-paint-brush' },
	{ id: 'download', label: 'Herunterladen', icon: 'ph-download-simple' }
] as const;

export type WizardStep = (typeof STEPS)[number]['id'];

/** What survives a page reload (kept in sessionStorage, so it ends with the tab). */
export interface StoredSession {
	step: WizardStep;
	sourceName: string;
	rows: DataRow[];
}

const SESSION_KEY = 'badge-generator-session';

const isRow = (row: unknown): row is DataRow =>
	!!row &&
	typeof (row as DataRow).key === 'string' &&
	typeof (row as DataRow).selected === 'boolean' &&
	typeof (row as DataRow).data === 'object';

export function loadSession(storage: Storage | undefined): StoredSession | undefined {
	try {
		const stored = JSON.parse(storage?.getItem(SESSION_KEY) ?? 'null');
		if (!stored || !Array.isArray(stored.rows) || !stored.rows.every(isRow)) return undefined;
		// A running generation is not restored: go back to the design step
		const step = STEPS.some((s) => s.id === stored.step) ? stored.step : 'data';
		return {
			step: step === 'download' ? 'design' : step,
			sourceName: String(stored.sourceName ?? ''),
			rows: stored.rows.map((r: DataRow) => ({ ...r, data: r.data as TableRow }))
		};
	} catch {
		return undefined;
	}
}

export function saveSession(storage: Storage | undefined, session: StoredSession): void {
	try {
		if (session.rows.length === 0) storage?.removeItem(SESSION_KEY);
		else storage?.setItem(SESSION_KEY, JSON.stringify(session));
	} catch {
		// Storage full or blocked: the session just won't survive a reload
	}
}
