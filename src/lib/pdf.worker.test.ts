import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import type { PDFWorkerRequest } from './pdfWorkerClient';

const generatePDF = vi.hoisted(() => vi.fn());
vi.mock('./generatePDF', () => ({ generatePDF }));

const fakeSelf = {
	postMessage: vi.fn(),
	onmessage: null as null | ((event: MessageEvent<PDFWorkerRequest>) => Promise<void>)
};

beforeAll(async () => {
	vi.stubGlobal('self', fakeSelf);
	vi.spyOn(console, 'error').mockImplementation(() => {});
	await import('./pdf.worker');
});
afterAll(() => {
	vi.unstubAllGlobals();
	vi.restoreAllMocks();
});

const request = { params: { fileData: [], brand: 'DMUN', type: 'FLAG' } } as PDFWorkerRequest;

describe('pdf.worker', () => {
	it('posts progress messages and transfers the finished PDF', async () => {
		generatePDF.mockImplementationOnce(async (_params, reporter) => {
			reporter.progress(1, 1);
			reporter.saving();
			reporter.warning({ type: 'IMAGE', message: 'm', path: [] });
			return new Uint8Array([7, 8]);
		});
		await fakeSelf.onmessage!({ data: request } as MessageEvent<PDFWorkerRequest>);

		expect(generatePDF).toHaveBeenCalledWith(request.params, expect.anything());
		const messages = fakeSelf.postMessage.mock.calls;
		expect(messages.map(([m]) => m.type)).toEqual(['progress', 'saving', 'warning', 'done']);
		const [done, transfer] = messages[3];
		expect(new Uint8Array(done.pdf)).toEqual(new Uint8Array([7, 8]));
		expect(transfer).toEqual([done.pdf]);
	});

	it('posts an error message if generation fails', async () => {
		fakeSelf.postMessage.mockClear();
		generatePDF.mockRejectedValueOnce(new Error('kaputt'));
		await fakeSelf.onmessage!({ data: request } as MessageEvent<PDFWorkerRequest>);
		generatePDF.mockRejectedValueOnce('string error');
		await fakeSelf.onmessage!({ data: request } as MessageEvent<PDFWorkerRequest>);
		expect(fakeSelf.postMessage.mock.calls.map(([m]) => m)).toEqual([
			{ type: 'error', message: 'kaputt' },
			{ type: 'error', message: 'string error' }
		]);
	});
});
