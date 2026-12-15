/**
 * Parses a Plane/Jira short key like "ENG-42" into { identifier: "ENG", sequenceId: 42 }.
 */
export function parseWorkItemKey(raw: string): { identifier: string; sequenceId: number } | null {
	const match = /^([A-Za-z0-9]+)-(\d+)$/.exec(raw.trim());
	if (!match) return null;
	const sequenceId = Number.parseInt(match[2], 10);
	if (!Number.isSafeInteger(sequenceId) || sequenceId <= 0) return null;
	return { identifier: match[1].toUpperCase(), sequenceId };
}

/**
 * RFC-4180 CSV cell escaping with spreadsheet formula-injection neutralization.
 */
export function toCsvCell(value: string | number | null | undefined): string {
	if (value === null || value === undefined) return '';
	let str = String(value);
	// Neutralize CSV formula injection (Excel/Sheets)
	if (/^[=+\-@\t\r]/.test(str)) {
		str = `'${str}`;
	}
	if (/[",\n\r]/.test(str)) {
		return `"${str.replace(/"/g, '""')}"`;
	}
	return str;
}

export function issuesToCsv(
	rows: Array<{
		key: string;
		name: string;
		state: string;
		priority: string;
		startDate: string | null;
		targetDate: string | null;
		point: number | null;
		createdAt: string;
	}>
): string {
	const header = ['Key', 'Title', 'State', 'Priority', 'Start Date', 'Due Date', 'Points', 'Created At'];
	const lines = [
		header.join(','),
		...rows.map((r) =>
			[
				toCsvCell(r.key),
				toCsvCell(r.name),
				toCsvCell(r.state),
				toCsvCell(r.priority),
				toCsvCell(r.startDate),
				toCsvCell(r.targetDate),
				toCsvCell(r.point),
				toCsvCell(r.createdAt)
			].join(',')
		)
	];
	return lines.join('\r\n');
}
