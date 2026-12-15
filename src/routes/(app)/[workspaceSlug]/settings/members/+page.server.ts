import { and, desc, eq, isNull } from 'drizzle-orm';
import type { PageServerLoad } from './$types';
import { ROLE } from '#lib/constants/plane';
import { db } from '#lib/server/db';
import { users, workspaceInvites, workspaceMembers } from '#lib/server/db/schema';
import { requireWorkspaceAccess } from '#lib/server/permissions';

export const load: PageServerLoad = async ({ parent, params }) => {
	const { user } = await parent();
	const { workspace, membership } = await requireWorkspaceAccess(user.id, params.workspaceSlug);

	const [members, invites] = await Promise.all([
		db
			.select({
				id: workspaceMembers.id,
				role: workspaceMembers.role,
				user: {
					id: users.id,
					displayName: users.displayName,
					email: users.email
				}
			})
			.from(workspaceMembers)
			.innerJoin(users, eq(workspaceMembers.memberId, users.id))
			.where(
				and(
					eq(workspaceMembers.workspaceId, workspace.id),
					eq(workspaceMembers.isActive, true),
					isNull(workspaceMembers.deletedAt)
				)
			),
		membership.role === ROLE.ADMIN
			? db
					.select()
					.from(workspaceInvites)
					.where(
						and(
							eq(workspaceInvites.workspaceId, workspace.id),
							eq(workspaceInvites.accepted, false),
							isNull(workspaceInvites.deletedAt)
						)
					)
					.orderBy(desc(workspaceInvites.createdAt))
			: Promise.resolve([])
	]);

	return { members, invites, isAdmin: membership.role === ROLE.ADMIN };
};
