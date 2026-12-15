export const SORT_ORDER_STEP = 10000;
export const DEFAULT_SORT_ORDER = 65535;

/**
 * Computes a float sort_order for O(1) drag-and-drop insertion between two neighbors.
 * Mirrors Plane's 10,000-step spacing strategy.
 */
export function computeInsertedSortOrder(
	prevSortOrder: number | null | undefined,
	nextSortOrder: number | null | undefined
): number {
	const hasPrev = typeof prevSortOrder === 'number' && Number.isFinite(prevSortOrder);
	const hasNext = typeof nextSortOrder === 'number' && Number.isFinite(nextSortOrder);

	if (hasPrev && hasNext) {
		return (prevSortOrder + nextSortOrder) / 2;
	}
	if (hasPrev) {
		return prevSortOrder + SORT_ORDER_STEP;
	}
	if (hasNext) {
		return nextSortOrder - SORT_ORDER_STEP;
	}
	return DEFAULT_SORT_ORDER;
}

/**
 * Deterministically maps a UUID string to a signed 32-bit integer for
 * PostgreSQL `pg_advisory_xact_lock(int)` per-project sequence serialization.
 */
export function uuidToAdvisoryLockKey(uuid: string): number {
	const hex = uuid.replace(/-/g, '').slice(0, 8);
	const parsed = Number.parseInt(hex, 16);
	if (Number.isNaN(parsed)) return 0;
	// Convert unsigned 32-bit to signed 32-bit int
	return parsed | 0;
}

export function stripHtmlTags(html: string | null | undefined): string {
	if (!html) return '';
	return html
		.replace(/<[^>]*>/g, ' ')
		.replace(/\s+/g, ' ')
		.trim();
}

export function slugify(input: string): string {
	return input
		.toLowerCase()
		.trim()
		.replace(/[^a-z0-9]+/g, '-')
		.replace(/^-+|-+$/g, '')
		.slice(0, 48);
}
