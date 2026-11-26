/** `id → name` of stores or lists, for table cells. */
export function namesById(
	items: readonly { id: string; name: string }[] | undefined,
) {
	return new Map((items ?? []).map((item) => [item.id, item.name]));
}

/** Share of `count` in `total`, 0–100 (0 when the total is 0). */
export function shareOf(count: number, total: number) {
	return total > 0 ? Math.round((count / total) * 100) : 0;
}
