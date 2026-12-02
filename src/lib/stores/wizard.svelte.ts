import type { TableRow } from '$lib/tableSchema';
import { toDataRows, type DataRow } from '$lib/ui/dataset';
import { DEFAULT_DESIGN, type DesignSettings, type TemplateChoice } from '$lib/ui/designSettings';
import { emptyTemplateState } from '$lib/ui/placardTemplate';
import { hasErrors, issuesByRow, validateRows } from '$lib/ui/rowValidation';
import { STEPS, type StoredSession, type WizardStep } from '$lib/ui/sessionStore';

/** State of the generator, shared by all steps. */
export class WizardState {
	step = $state<WizardStep>('data');
	rows = $state<DataRow[]>([]);
	/** Where the data came from (file name, "Einzeleingabe", …) */
	sourceName = $state('');
	/** Titles in the image list, once loaded */
	imageTitles = $state<ReadonlySet<string>>();
	design = $state<DesignSettings>({ ...DEFAULT_DESIGN });
	template = $state<TemplateChoice>({ state: emptyTemplateState(), mode: 'front' });
	/** Row to scroll to and highlight in the review step */
	focusRow = $state<number>();

	issues = $derived(
		validateRows(
			this.rows.map((r) => r.data),
			{ imageTitles: this.imageTitles }
		)
	);
	issueMap = $derived(issuesByRow(this.issues));
	/** Indices of the rows that go into the PDF */
	selectedIndices = $derived(this.rows.flatMap((r, i) => (r.selected ? [i] : [])));
	selectedRows = $derived(this.selectedIndices.map((i) => this.rows[i].data));
	/** Selected rows that still have errors */
	blockingRows = $derived(this.selectedIndices.filter((i) => hasErrors(this.issueMap.get(i))));

	/** Whether the user can go to `step` now. */
	canEnter(step: WizardStep): boolean {
		switch (step) {
			case 'data':
				return true;
			case 'review':
				return this.rows.length > 0;
			default:
				return (
					this.selectedIndices.length > 0 &&
					this.blockingRows.length === 0 &&
					this.design.types.length > 0
				);
		}
	}

	goTo(step: WizardStep): void {
		if (this.canEnter(step)) {
			this.step = step;
			if (typeof window !== 'undefined') window.scrollTo?.({ top: 0 });
		}
	}

	next(): void {
		const index = STEPS.findIndex((s) => s.id === this.step);
		if (index < STEPS.length - 1) this.goTo(STEPS[index + 1].id);
	}

	back(): void {
		const index = STEPS.findIndex((s) => s.id === this.step);
		if (index > 0) this.goTo(STEPS[index - 1].id);
	}

	/** Replaces the dataset and continues with the review. */
	load(rows: TableRow[], sourceName: string): void {
		this.rows = toDataRows(rows);
		this.sourceName = sourceName;
		this.focusRow = undefined;
		this.goTo('review');
	}

	reset(): void {
		this.rows = [];
		this.sourceName = '';
		this.step = 'data';
	}

	/** Opens the review step at a row (e.g. from a generation warning). */
	showRow(index: number): void {
		this.focusRow = index;
		this.goTo('review');
	}

	restore(session: StoredSession): void {
		this.rows = session.rows;
		this.sourceName = session.sourceName;
		this.step = session.step;
		if (!this.canEnter(this.step)) this.step = this.rows.length > 0 ? 'review' : 'data';
	}

	snapshot(): StoredSession {
		return $state.snapshot({ step: this.step, sourceName: this.sourceName, rows: this.rows });
	}
}
