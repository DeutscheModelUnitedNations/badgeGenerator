import { listImages, toSortField } from '$lib/server/images';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals, url }) => {
	const sort = toSortField(url.searchParams.get('sort'));
	const order = url.searchParams.get('order') || 'asc';
	const images = await listImages(locals.db, sort, order === 'desc' ? 'DESC' : 'ASC');
	return { images, sort, order };
};
