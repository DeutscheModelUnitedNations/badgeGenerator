import type { TableRow } from '$lib/tableSchema';
import { countryDisplayName } from './countries';

import { MEDIA_CONSENT_OPTIONS, type MediaConsentStatus } from './fields';

const MEDIA_CONSENT_VALUES = MEDIA_CONSENT_OPTIONS.map((o) => o.value);

/** 'country' picks a flag by country code, 'image' uses an image from the image list. */
export type CountryInputMode = 'country' | 'image';

/** State of the single entry form on the start page. */
export interface SingleEntryForm {
	name: string;
	committee: string;
	pronouns: string;
	id: string;
	mediaConsentStatus: MediaConsentStatus;
	countryInputMode: CountryInputMode;
	countryName: string;
	countryAlpha2Code: string;
	alternativeImage: string;
	/** Optional display name replacing the selected country's name */
	countryNameOverride: string;
}

/** Prefill values for the form (from a session link). */
interface SingleEntryParams {
	name?: string;
	countryName?: string;
	countryAlpha2Code?: string;
	alternativeImage?: string;
	committee?: string;
	pronouns?: string;
	id?: string;
	mediaConsentStatus?: string;
}

export function emptySingleEntryForm(): SingleEntryForm {
	return {
		name: '',
		committee: '',
		pronouns: '',
		id: '',
		mediaConsentStatus: 'NOT_SET',
		countryInputMode: 'country',
		countryName: '',
		countryAlpha2Code: '',
		alternativeImage: '',
		countryNameOverride: ''
	};
}

function hasCountry(form: SingleEntryForm): boolean {
	if (form.countryInputMode === 'image') return !!form.countryName && !!form.alternativeImage;
	return !!form.countryAlpha2Code;
}

/** Name or committee plus a country (or image with display name) are required. */
export function canSubmitSingleEntry(form: SingleEntryForm): boolean {
	return (!!form.name || !!form.committee) && hasCountry(form);
}

/** The table row for a valid form, or undefined if required fields are missing. */
export function buildSingleEntry(form: SingleEntryForm): TableRow | undefined {
	if (!canSubmitSingleEntry(form)) return undefined;
	const isImage = form.countryInputMode === 'image';
	const override = isImage ? '' : form.countryNameOverride.trim();
	return {
		name: form.name || undefined,
		countryName: override || form.countryName || undefined,
		countryAlpha2Code: isImage ? undefined : form.countryAlpha2Code,
		alternativeImage: isImage ? form.alternativeImage : undefined,
		committee: form.committee || undefined,
		pronouns: form.pronouns || undefined,
		id: form.id || undefined,
		mediaConsentStatus: form.mediaConsentStatus
	};
}

function parseMediaConsent(value?: string): MediaConsentStatus | undefined {
	const upper = value?.toUpperCase();
	return MEDIA_CONSENT_VALUES.find((v) => v === upper);
}

/** Country fields for a prefilled country code; a differing name becomes the override. */
function countryFieldsFromCode(code: string, countryName?: string): Partial<SingleEntryForm> {
	const defaultName = countryDisplayName(code);
	const fields: Partial<SingleEntryForm> = { countryAlpha2Code: code };
	if (defaultName) fields.countryName = defaultName;
	if (countryName && countryName !== defaultName) fields.countryNameOverride = countryName;
	return fields;
}

function countryFieldsFromParams(params: SingleEntryParams): Partial<SingleEntryForm> {
	if (params.alternativeImage) {
		return {
			countryInputMode: 'image',
			alternativeImage: params.alternativeImage,
			...(params.countryName ? { countryName: params.countryName } : {})
		};
	}
	if (params.countryAlpha2Code) {
		return countryFieldsFromCode(params.countryAlpha2Code.toUpperCase(), params.countryName);
	}
	return {};
}

/** Applies prefill values to a form; empty values keep the form's defaults. */
export function applySingleEntryParams(
	form: SingleEntryForm,
	params: SingleEntryParams
): SingleEntryForm {
	const textFields = (['name', 'committee', 'pronouns', 'id'] as const).filter((k) => params[k]);
	const mediaConsentStatus = parseMediaConsent(params.mediaConsentStatus);
	return {
		...form,
		...Object.fromEntries(textFields.map((k) => [k, params[k]])),
		...countryFieldsFromParams(params),
		...(mediaConsentStatus ? { mediaConsentStatus } : {})
	};
}

/** Form state for editing an existing row. */
export function singleEntryFormFromRow(row: TableRow): SingleEntryForm {
	return applySingleEntryParams(emptySingleEntryForm(), row);
}
