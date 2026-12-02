/**
 * Renders the first page of a PDF onto a canvas with pdf.js. Used for the live
 * preview instead of an iframe: browsers set to download PDFs would otherwise
 * download a file on every change, and mobile browsers often show nothing.
 */
type PdfJs = typeof import('pdfjs-dist');

let pdfjs: Promise<PdfJs> | undefined;

function loadPdfJs(): Promise<PdfJs> {
	pdfjs ??= Promise.all([
		import('pdfjs-dist'),
		import('pdfjs-dist/build/pdf.worker.min.mjs?url')
	]).then(([lib, worker]) => {
		lib.GlobalWorkerOptions.workerSrc = worker.default;
		return lib;
	});
	return pdfjs;
}

/** Draws page 1 of `bytes` into `canvas`, `width` CSS pixels wide (sharp on HiDPI screens). */
export async function renderFirstPage(
	bytes: Uint8Array,
	canvas: HTMLCanvasElement,
	width: number
): Promise<void> {
	const lib = await loadPdfJs();
	const doc = await lib.getDocument({ data: bytes }).promise;
	try {
		const page = await doc.getPage(1);
		const unscaled = page.getViewport({ scale: 1 });
		const ratio = window.devicePixelRatio || 1;
		const viewport = page.getViewport({ scale: (width / unscaled.width) * ratio });
		canvas.width = Math.round(viewport.width);
		canvas.height = Math.round(viewport.height);
		canvas.style.width = `${width}px`;
		canvas.style.height = `${Math.round(viewport.height / ratio)}px`;
		const context = canvas.getContext('2d');
		if (!context) return;
		await page.render({ canvasContext: context, viewport }).promise;
	} finally {
		await doc.destroy();
	}
}
