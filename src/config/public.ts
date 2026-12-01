import { building } from '$app/environment';
import { env } from '$env/dynamic/public';
import { z } from 'zod';

const schema = z.object({
	PUBLIC_VERSION: z.optional(z.string()),
	PUBLIC_SHA: z.optional(z.string()),
	/** Base URL of the asset CDN, i.e. the directory that contains `manifest.json`. */
	PUBLIC_CDN_URL: z.optional(z.string().url())
});

export const configPublic = building ? ({} as z.infer<typeof schema>) : schema.parse(env);
