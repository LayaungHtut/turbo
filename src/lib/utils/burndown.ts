import { formatIsoDate } from './calendar';

export interface BurndownPoint {
	date: string;
	idealRemaining: number;
	actualRemaining: number;
}

/**
 * Computes daily ideal vs. actual remaining work items across a Cycle's [startDate, endDate] window.
 */
export function computeCycleBurndown(params: {
	startDate: Date | string | null;
	endDate: Date | string | null;
	issues: Array<{ completedAt: string | null }>;
}): BurndownPoint[] {
	if (!params.startDate || !params.endDate) return [];
	const start = new Date(params.startDate);
	const end = new Date(params.endDate);
	if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || end < start) return [];

	const msPerDay = 86_400_000;
	const startDay = Date.UTC(start.getUTCFullYear(), start.getUTCMonth(), start.getUTCDate());
	const endDay = Date.UTC(end.getUTCFullYear(), end.getUTCMonth(), end.getUTCDate());
	const totalDays = Math.min(Math.round((endDay - startDay) / msPerDay), 90);
	const totalIssues = params.issues.length;

	const points: BurndownPoint[] = [];
	for (let dayIdx = 0; dayIdx <= totalDays; dayIdx++) {
		const currentMs = startDay + dayIdx * msPerDay;
		const iso = formatIsoDate(new Date(currentMs));
		const idealRemaining =
			totalDays === 0
				? 0
				: Number((totalIssues * (1 - dayIdx / totalDays)).toFixed(2));

		const completedByEndOfDay = params.issues.filter((i) => {
			if (!i.completedAt) return false;
			return i.completedAt.slice(0, 10) <= iso;
		}).length;

		points.push({
			date: iso,
			idealRemaining,
			actualRemaining: Math.max(0, totalIssues - completedByEndOfDay)
		});
	}

	return points;
}
