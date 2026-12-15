import { error } from '@sveltejs/kit';
import { and, eq, isNull } from 'drizzle-orm';
import type { PageServerLoad } from './$types';
import { db } from '#lib/server/db';
import { cycleIssues, cycles } from '#lib/server/db/schema';
import { listProjectIssues } from '#lib/server/services/issue';

export const load: PageServerLoad = async ({ parent, params }) => {
	const { user, project, projectRole, workspaceRole } = await parent();

	const [cycle] = await db
		.select()
		.from(cycles)
		.where(
			and(eq(cycles.id, params.cycleId), eq(cycles.projectId, project.id), isNull(cycles.deletedAt))
		)
		.limit(1);

	if (!cycle) throw error(404, 'Cycle not found');

	const [allIssues, links] = await Promise.all([
		listProjectIssues({
			projectId: project.id,
			userId: user.id,
			projectRole,
			workspaceRole,
			guestViewAllFeatures: project.guestViewAllFeatures
		}),
		db
			.select({ issueId: cycleIssues.issueId })
			.from(cycleIssues)
			.where(and(eq(cycleIssues.cycleId, cycle.id), isNull(cycleIssues.deletedAt)))
	]);

	const linkedIds = new Set(links.map((l) => l.issueId));
	return {
		cycle,
		assignedIssues: allIssues.filter((i) => linkedIds.has(i.id)),
		availableIssues: allIssues.filter((i) => !linkedIds.has(i.id))
	};
};
