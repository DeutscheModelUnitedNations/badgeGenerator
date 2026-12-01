/// <reference lib="webworker" />
/**
 * Runs PDF generation off the main thread, so the page stays responsive while
 * pdf-lib draws pages and assembles the file. Started by `pdfWorkerClient.ts`.
 */
import { generatePDF } from './generatePDF';
import type { PDFWorkerRequest, PDFWorkerResponse } from './pdfWorkerClient';

declare const self: DedicatedWorkerGlobalScope;

const post = (message: PDFWorkerResponse, transfer: Transferable[] = []) =>
	self.postMessage(message, transfer);

self.onmessage = async (event: MessageEvent<PDFWorkerRequest>) => {
	try {
		const bytes = await generatePDF(event.data.params, {
			progress: (current, total) => post({ type: 'progress', current, total }),
			saving: () => post({ type: 'saving' }),
			warning: (warning) => post({ type: 'warning', warning })
		});
		// Hand the buffer over instead of copying it.
		const buffer = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength);
		post({ type: 'done', pdf: buffer as ArrayBuffer }, [buffer as ArrayBuffer]);
	} catch (error) {
		console.error('Error generating PDF in worker:', error);
		post({ type: 'error', message: error instanceof Error ? error.message : String(error) });
	}
};
