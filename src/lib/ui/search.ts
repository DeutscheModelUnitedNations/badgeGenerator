/** Case-insensitive substring match, used by the search fields. */
export function matchesQuery(text: string, query: string): boolean {
	return text.toLowerCase().includes(query.toLowerCase());
}

/** Items whose title matches `query`; a blank query returns all. */
export function filterByTitle<T extends { title: string }>(items: T[], query: string): T[] {
	if (!query.trim()) return items;
	return items.filter((item) => matchesQuery(item.title, query));
}
