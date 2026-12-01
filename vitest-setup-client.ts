import '@testing-library/jest-dom/vitest';

// jsdom lacks these browser APIs used by the UI
globalThis.ResizeObserver ??= class {
	observe() {}
	unobserve() {}
	disconnect() {}
} as unknown as typeof ResizeObserver;
window.scrollTo = () => {};
Element.prototype.scrollIntoView ??= () => {};

// SvelteKit's runtime env is not available outside the dev server
import { vi } from 'vitest';
vi.mock('$env/dynamic/public', () => ({ env: {} }));
