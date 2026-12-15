import { and, eq, isNull } from 'drizzle-orm';
import type { PageServerLoad } from './$types';
import { db } from '#lib/server/db';
import { deployBoards, projectMembers, users } from '#lib/server/db/schema';

export const load: PageServerLoad = async ({ parent }) => {
	const { project } = await parent();

	const [members, [deployBoard]] = await Promise.all([
		db
			.select({
				id: projectMembers.id,
				role: projectMembers.role,
				user: {
					id: users.id,
					displayName: users.displayName,
					email: users.email,
					username: users.username
				}
			})
			.from(projectMembers)
			.innerJoin(users, eq(projectMembers.memberId, users.id))
			.where(
				and(
					eq(projectMembers.projectId, project.id),
					eq(projectMembers.isActive, true),
					isNull(projectMembers.deletedAt)
				)
			),
		db
			.select()
			.from(deployBoards)
			.where(and(eq(deployBoards.projectId, project.id), isNull(deployBoards.deletedAt)))
			.limit(1)
	]);

	return { members, deployBoard: deployBoard ?? null };
};
