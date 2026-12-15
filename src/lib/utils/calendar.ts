export interface CalendarDayCell {
	isoDate: string; // YYYY-MM-DD
	dayOfMonth: number;
	inCurrentMonth: boolean;
}

export function formatIsoDate(date: Date): string {
	const y = date.getUTCFullYear();
	const m = String(date.getUTCMonth() + 1).padStart(2, '0');
	const d = String(date.getUTCDate()).padStart(2, '0');
	return `${y}-${m}-${d}`;
}

/**
 * Generates a 42-day (6-week) Sunday-to-Saturday calendar grid for a given UTC year/month (0-indexed month).
 */
export function buildMonthGrid(year: number, month: number): CalendarDayCell[] {
	const firstOfMonth = new Date(Date.UTC(year, month, 1));
	const startWeekday = firstOfMonth.getUTCDay(); // 0 = Sun
	const gridStart = new Date(Date.UTC(year, month, 1 - startWeekday));

	const cells: CalendarDayCell[] = [];
	for (let i = 0; i < 42; i++) {
		const d = new Date(gridStart.getTime() + i * 86_400_000);
		cells.push({
			isoDate: formatIsoDate(d),
			dayOfMonth: d.getUTCDate(),
			inCurrentMonth: d.getUTCMonth() === month
		});
	}
	return cells;
}

/**
 * Computes percentage left offset and width for a Gantt bar inside a window [windowStartIso, windowDays].
 */
export function computeGanttBarSpan(params: {
	startDate: string | null;
	targetDate: string | null;
	windowStartIso: string;
	windowDays: number;
}): { leftPct: number; widthPct: number } | null {
	const startStr = params.startDate ?? params.targetDate;
	const endStr = params.targetDate ?? params.startDate;
	if (!startStr || !endStr || params.windowDays <= 0) return null;

	const msPerDay = 86_400_000;
	const winStart = Date.parse(`${params.windowStartIso}T00:00:00Z`);
	const winEnd = winStart + params.windowDays * msPerDay;
	const itemStart = Date.parse(`${startStr}T00:00:00Z`);
	const itemEnd = Math.max(Date.parse(`${endStr}T00:00:00Z`) + msPerDay, itemStart + msPerDay);

	if (itemEnd <= winStart || itemStart >= winEnd) return null;

	const clampedStart = Math.max(itemStart, winStart);
	const clampedEnd = Math.min(itemEnd, winEnd);
	const totalMs = params.windowDays * msPerDay;

	return {
		leftPct: ((clampedStart - winStart) / totalMs) * 100,
		widthPct: Math.max(((clampedEnd - clampedStart) / totalMs) * 100, 100 / params.windowDays)
	};
}
