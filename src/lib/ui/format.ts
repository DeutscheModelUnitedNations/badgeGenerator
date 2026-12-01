import type { ImageListItem } from '$lib/types';

export function formatFileSize(bytes?: number): string {
	if (!bytes) return '-';
	if (bytes < 1024) return `${bytes} B`;
	if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
	return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

/** German date (dd.mm.yyyy), optionally with time; `-` when missing. */
export function formatDate(dateStr?: string, withTime = false): string {
	if (!dateStr) return '-';
	return new Date(dateStr).toLocaleDateString('de-DE', {
		day: '2-digit',
		month: '2-digit',
		year: 'numeric',
		...(withTime ? { hour: '2-digit', minute: '2-digit' } : {})
	});
}

/** Triggers a browser download of `href` under `filename`. */
export function downloadUrl(href: string, filename: string) {
	const a = document.createElement('a');
	a.href = href;
	a.download = filename;
	document.body.appendChild(a);
	a.click();
	document.body.removeChild(a);
}

function downloadImage(image: ImageListItem) {
	downloadUrl(image.url, `${image.title}.${image.extension}`);
}

/** Callbacks shared by the image list views (grid, table, card). */
export interface ImageActions {
	onPreview?: (image: ImageListItem) => void;
	onRename?: (image: ImageListItem) => void;
	onDelete?: (image: ImageListItem) => void;
	onCopy?: (title: string) => void;
}

interface ImageAction {
	/** Label in the card menu */
	label: string;
	/** Tooltip in the table */
	title: string;
	icon: string;
	danger?: boolean;
	run: () => void;
}

/** The actions offered for an image in the card menu and the table row. */
export function imageActionList(image: ImageListItem, actions: ImageActions): ImageAction[] {
	return [
		{
			label: 'Kopieren',
			title: 'Titel kopieren',
			icon: 'ph-copy',
			run: () => actions.onCopy?.(image.title)
		},
		{
			label: 'Download',
			title: 'Herunterladen',
			icon: 'ph-download-simple',
			run: () => downloadImage(image)
		},
		{
			label: 'Umbenennen',
			title: 'Umbenennen',
			icon: 'ph-pencil-simple',
			run: () => actions.onRename?.(image)
		},
		{
			label: 'Löschen',
			title: 'Löschen',
			icon: 'ph-trash',
			danger: true,
			run: () => actions.onDelete?.(image)
		}
	];
}

/** Message of an unknown thrown value, with a German fallback. */
export function errorMessage(e: unknown, fallback = 'Ein Fehler ist aufgetreten'): string {
	return e instanceof Error ? e.message : fallback;
}
