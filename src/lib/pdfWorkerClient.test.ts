import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { generatePDFInWorker, type PDFWorkerResponse } from './pdfWorkerClient';
import { WarningType } from './generationEvents';
import type { GeneratePDFParams } from './generatePDF';
import { recordingReporter } from './testing/pdfFixtures';

class FakeWorker {
	static last: FakeWorker;
	onmessage: ((event: MessageEvent<PDFWorkerResponse>) => void) | null = null;
	onerror: ((event: ErrorEvent) => void) | null = null;
	postMessage = vi.fn();
	terminate = vi.fn();
	constructor(
		public url: URL,
		public options: WorkerOptions
	) {
		FakeWorker.last = this;
	}
	reply(message: PDFWorkerResponse) {
		this.onmessage?.({ data: message } as MessageEvent<PDFWorkerResponse>);
	}
}

const params: GeneratePDFParams = { fileData: [], brand: 'DMUN', type: 'FLAG' };

beforeEach(() => vi.stubGlobal('Worker', FakeWorker));
afterEach(() => vi.unstubAllGlobals());

describe('generatePDFInWorker', () => {
	it('forwards progress, saving and warnings and resolves with the PDF', async () => {
		const reporter = recordingReporter();
		const result = generatePDFInWorker(params, reporter);
		const worker = FakeWorker.last;
		expect(worker.options).toEqual({ type: 'module' });
		expect(worker.postMessage).toHaveBeenCalledWith({ params });

		const warning = { type: WarningType.IMAGE, message: 'm', path: ['0'] };
		worker.reply({ type: 'progress', current: 1, total: 2 });
		worker.reply({ type: 'saving' });
		worker.reply({ type: 'warning', warning });
		worker.reply({ type: 'done', pdf: new Uint8Array([1, 2, 3]).buffer });

		expect(await result).toEqual(new Uint8Array([1, 2, 3]));
		expect(reporter.progress).toHaveBeenCalledWith(1, 2);
		expect(reporter.saving).toHaveBeenCalledOnce();
		expect(reporter.warning).toHaveBeenCalledWith(warning);
		expect(worker.terminate).toHaveBeenCalledOnce();
	});

	it('rejects with the error the worker reports', async () => {
		const result = generatePDFInWorker(params, recordingReporter());
		FakeWorker.last.reply({ type: 'error', message: 'kaputt' });
		await expect(result).rejects.toThrow('kaputt');
		expect(FakeWorker.last.terminate).toHaveBeenCalled();
	});

	it('rejects if the worker crashes', async () => {
		const result = generatePDFInWorker(params, recordingReporter());
		FakeWorker.last.onerror?.({ message: '' } as ErrorEvent);
		await expect(result).rejects.toThrow('PDF worker crashed');
	});

	it('terminates the worker when aborted', async () => {
		const controller = new AbortController();
		const result = generatePDFInWorker(params, recordingReporter(), controller.signal);
		controller.abort();
		await expect(result).rejects.toThrow('PDF generation aborted');
		expect(FakeWorker.last.terminate).toHaveBeenCalled();
	});

	it('does not start a worker if already aborted', async () => {
		const controller = new AbortController();
		controller.abort();
		const before = FakeWorker.last;
		await expect(
			generatePDFInWorker(params, recordingReporter(), controller.signal)
		).rejects.toMatchObject({ name: 'AbortError' });
		expect(FakeWorker.last).toBe(before);
	});
});
