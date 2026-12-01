import type { Warning } from '$lib/generationEvents';

export { WarningType, type Warning } from '$lib/generationEvents';

let warnings = $state<Warning[]>([]);

export const resetWarnings = () => {
	warnings = [];
};

export const addWarning = (warning: Warning) => {
	console.log(warning);
	warnings = [...warnings, warning];
};

export const getWarnings = () => {
	return warnings;
};
