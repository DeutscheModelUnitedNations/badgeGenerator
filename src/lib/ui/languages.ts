import type { CountryNameLanguage } from '$lib/types';

/** Languages offered for automatically filled-in country names. */
export const COUNTRY_NAME_LANGUAGES: { code: CountryNameLanguage; label: string }[] = [
	{ code: 'deu', label: 'Deutsch' },
	{ code: 'eng', label: 'English' },
	{ code: 'fra', label: 'Français' },
	{ code: 'spa', label: 'Español' },
	{ code: 'ita', label: 'Italiano' },
	{ code: 'pol', label: 'Polski' },
	{ code: 'nld', label: 'Nederlands' },
	{ code: 'rus', label: 'Русский' },
	{ code: 'zho', label: '中文' },
	{ code: 'jpn', label: '日本語' },
	{ code: 'kor', label: '한국어' },
	{ code: 'ara', label: 'العربية' }
];
