import { and, desc, eq, isNotNull, isNull } from 'drizzle-orm';
import type { PageServerLoad } from './$types';
import { db } from '#lib/server/db';
import { issues } from '#lib/server/db/schema';

export const load: PageServerLoad = async ({ parent }) => {
	const { project } = await parent();
	const archivedIssues = await db
		.select({
			id: issues.id,
			sequenceId: issues.sequenceId,
			name: issues.name,
			priority: issues.priority,
			archivedAt: issues.archivedAt
		})
		.from(issues)
		.where(
			and(
				eq(issues.projectId, project.id),
				isNotNull(issues.archivedAt),
				isNull(issues.deletedAt)
			)
		)
		.orderBy(desc(issues.archivedAt));

	return { archivedIssues };
};
