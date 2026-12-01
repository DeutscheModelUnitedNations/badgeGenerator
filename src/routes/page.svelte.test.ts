import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/svelte';

vi.mock('$lib/pdfWorkerClient', () => ({ generatePDFInWorker: vi.fn() }));

import Page from './+page.svelte';

const renderPage = (data: Record<string, unknown> = {}) =>
	render(Page, { data: { sessionData: null, ...data } as never });

describe('start page', () => {
	it('switches to the generator for an entry and back', async () => {
		renderPage();
		await fireEvent.click(screen.getByRole('tab', { name: 'Einzeleingabe' }));
		await fireEvent.input(screen.getByPlaceholderText('Max Mustermann'), {
			target: { value: 'Max' }
		});
		await fireEvent.click(screen.getByRole('tab', { name: 'Bild' }));
		await fireEvent.input(screen.getByPlaceholderText('Anzeigename (z.B. Vereinte Nationen)'), {
			target: { value: 'X' }
		});
		expect(screen.getByRole('button', { name: /Schild erstellen/ })).toBeDisabled();
	});

	it('prefills the single entry from session data', async () => {
		renderPage({ sessionData: { name: 'Erika', countryAlpha2Code: 'DE' } });
		expect(await screen.findByDisplayValue('Erika')).toBeInTheDocument();
		await fireEvent.click(screen.getByRole('button', { name: /Schild erstellen/ }));
		expect(screen.getByRole('heading', { name: 'Generator' })).toBeInTheDocument();
		await fireEvent.click(screen.getByRole('button', { name: /Zurück/ }));
		expect(screen.getByRole('heading', { name: 'Namens- und Länderschilder' })).toBeInTheDocument();
	});

	it.each([
		['expired', 'Der Link ist abgelaufen. Bitte fordere einen neuen Link an.'],
		['not_found', 'Der Link ist ungültig.'],
		['error', 'Ein Fehler ist aufgetreten.']
	])('explains the token error %s', (tokenError, text) => {
		renderPage({ tokenError });
		expect(screen.getByText(text)).toBeInTheDocument();
	});
});
