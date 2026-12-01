import { z } from 'zod';
import WorldCountries from '@deutschemodelunitednations/world-countries';

/** Lowercase ISO 3166-1 alpha-2 codes of all countries, plus `un` for the UN flag. */
const VALID_COUNTRY_CODES = new Set([
	...WorldCountries.map((country) => country.cca2.toLocaleLowerCase()),
	'un'
]);

/** Empty values are allowed; the row-level checks below require a code or an image. */
export function isValidCountryCode(value: string | undefined): boolean {
	return !value || VALID_COUNTRY_CODES.has(value.toLocaleLowerCase());
}

// Define a base schema with the common properties
const rowSchema = z
	.object({
		name: z.string().optional(),
		committee: z.string().optional(),
		countryName: z.string().optional(),
		countryAlpha2Code: z.string().optional().refine(isValidCountryCode, {
			message:
				'Zelle muss ein gültiger <strong>ISO 3166-1 alpha-2 Code</strong> oder <span class="badge badge-neutral">UN</span> für die UN-Flagge sein'
		}),

		alternativeImage: z.string().optional(),
		pronouns: z.string().optional(),
		id: z
			.union([z.string(), z.number()])
			.optional()
			.transform((val) => val?.toString()),
		mediaConsentStatus: z
			.enum(['NOT_ALLOWED', 'PARTIALLY_ALLOWED', 'ALLOWED_ALL', 'NOT_SET'], {
				description: 'Mediennutzungserlaubnis'
			})
			.optional()
	})
	// Require either name OR committee
	.refine((data) => data.name || data.committee, {
		message: `Entweder <span class="badge badge-neutral">name</span> oder <span class="badge badge-neutral">committee</span> muss einen Wert enthalten`
	})
	// Require either countryAlpha2Code OR alternativeImage
	.refine((data) => data.countryAlpha2Code || data.alternativeImage, {
		message: `Entweder <span class="badge badge-neutral">countryAlpha2Code</span> oder <span class="badge badge-neutral">alternativeImage</span> muss einen Wert enthalten`
	})
	// Don't allow both countryAlpha2Code AND alternativeImage
	.refine((data) => !(data.countryAlpha2Code && data.alternativeImage), {
		message: `<span class="badge badge-neutral">countryAlpha2Code</span> und <span class="badge badge-neutral">alternativeImage</span> dürfen nicht gleichzeitig einen Wert enthalten`
	})
	// Require countryName when using alternativeImage without countryAlpha2Code
	.refine((data) => !(data.alternativeImage && !data.countryAlpha2Code && !data.countryName), {
		message: `<span class="badge badge-neutral">countryName</span> muss einen Wert enthalten, wenn <span class="badge badge-neutral">alternativeImage</span> ohne <span class="badge badge-neutral">countryAlpha2Code</span> verwendet wird`
	});

export const tableSchema = z.array(rowSchema);

export type TableSchema = z.infer<typeof tableSchema>;
export type TableRow = z.infer<typeof rowSchema>;
