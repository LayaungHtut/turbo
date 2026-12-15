import { and, desc, eq, isNull } from 'drizzle-orm';
import type { PageServerLoad } from './$types';
import { db } from '#lib/server/db';
import { issues, projects } from '#lib/server/db/schema';

export const load: PageServerLoad = async ({ parent }) => {
	const { workspace, user } = await parent();

	const drafts = await db
		.select({
			id: issues.id,
			projectId: issues.projectId,
			projectName: projects.name,
			projectIdentifier: projects.identifier,
			sequenceId: issues.sequenceId,
			name: issues.name,
			priority: issues.priority,
			createdAt: issues.createdAt
		})
		.from(issues)
		.innerJoin(projects, eq(issues.projectId, projects.id))
		.where(
			and(
				eq(issues.workspaceId, workspace.id),
				eq(issues.createdById, user.id),
				eq(issues.isDraft, true),
				isNull(issues.deletedAt)
			)
		)
		.orderBy(desc(issues.createdAt));

	return { drafts };
};
