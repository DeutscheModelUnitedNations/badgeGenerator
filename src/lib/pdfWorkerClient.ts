import type { GeneratePDFParams } from './generatePDF';
import type { GenerationReporter, Warning } from './generationEvents';

export type PDFWorkerRequest = { params: GeneratePDFParams };

export type PDFWorkerResponse =
	| { type: 'progress'; current: number; total: number }
	| { type: 'saving' }
	| { type: 'warning'; warning: Warning }
	| { type: 'done'; pdf: ArrayBuffer }
	| { type: 'error'; message: string };

/**
 * Generates a PDF in a dedicated Web Worker. Each call gets a fresh worker
 * that is terminated afterwards, which releases all memory of large PDFs.
 *
 * `params` must be structured-cloneable: pass plain data, e.g. use
 * `$state.snapshot()` for Svelte state. Aborting `signal` kills the worker
 * immediately and rejects with an `AbortError`.
 */
export function generatePDFInWorker(
	params: GeneratePDFParams,
	reporter: GenerationReporter,
	signal?: AbortSignal
): Promise<Uint8Array> {
	return new Promise((resolve, reject) => {
		if (signal?.aborted) {
			reject(new DOMException('PDF generation aborted', 'AbortError'));
			return;
		}

		const worker = new Worker(new URL('./pdf.worker.ts', import.meta.url), { type: 'module' });

		const finish = () => {
			worker.terminate();
			signal?.removeEventListener('abort', onAbort);
		};
		const onAbort = () => {
			finish();
			reject(new DOMException('PDF generation aborted', 'AbortError'));
		};
		signal?.addEventListener('abort', onAbort);

		worker.onmessage = (event: MessageEvent<PDFWorkerResponse>) => {
			const message = event.data;
			switch (message.type) {
				case 'progress':
					reporter.progress(message.current, message.total);
					break;
				case 'saving':
					reporter.saving();
					break;
				case 'warning':
					reporter.warning(message.warning);
					break;
				case 'done':
					finish();
					resolve(new Uint8Array(message.pdf));
					break;
				case 'error':
					finish();
					reject(new Error(message.message));
					break;
			}
		};
		worker.onerror = (event) => {
			finish();
			reject(new Error(event.message || 'PDF worker crashed'));
		};

		worker.postMessage({ params } satisfies PDFWorkerRequest);
	});
}
