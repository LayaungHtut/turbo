import { error } from '@sveltejs/kit';
import { and, eq, isNull } from 'drizzle-orm';
import type { PageServerLoad } from './$types';
import { db } from '#lib/server/db';
import { moduleIssues, modules } from '#lib/server/db/schema';
import { listProjectIssues } from '#lib/server/services/issue';

export const load: PageServerLoad = async ({ parent, params }) => {
	const { user, project, projectRole, workspaceRole } = await parent();

	const [mod] = await db
		.select()
		.from(modules)
		.where(
			and(
				eq(modules.id, params.moduleId),
				eq(modules.projectId, project.id),
				isNull(modules.deletedAt)
			)
		)
		.limit(1);

	if (!mod) throw error(404, 'Module not found');

	const [allIssues, links] = await Promise.all([
		listProjectIssues({
			projectId: project.id,
			userId: user.id,
			projectRole,
			workspaceRole,
			guestViewAllFeatures: project.guestViewAllFeatures
		}),
		db
			.select({ issueId: moduleIssues.issueId })
			.from(moduleIssues)
			.where(and(eq(moduleIssues.moduleId, mod.id), isNull(moduleIssues.deletedAt)))
	]);

	const linkedIds = new Set(links.map((l) => l.issueId));
	return {
		module: mod,
		assignedIssues: allIssues.filter((i) => linkedIds.has(i.id)),
		availableIssues: allIssues.filter((i) => !linkedIds.has(i.id))
	};
};
