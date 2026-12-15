import { redirect } from '@sveltejs/kit';
import { and, desc, eq, isNull } from 'drizzle-orm';
import type { PageServerLoad } from './$types';
import { db } from '#lib/server/db';
import { workspaceInvites, workspaces } from '#lib/server/db/schema';

export const load: PageServerLoad = async ({ locals }) => {
	if (!locals.user) throw redirect(303, '/sign-in');

	const pendingInvites = await db
		.select({
			id: workspaceInvites.id,
			role: workspaceInvites.role,
			createdAt: workspaceInvites.createdAt,
			workspaceName: workspaces.name,
			workspaceSlug: workspaces.slug
		})
		.from(workspaceInvites)
		.innerJoin(workspaces, eq(workspaceInvites.workspaceId, workspaces.id))
		.where(
			and(
				eq(workspaceInvites.email, locals.user.email.toLowerCase()),
				eq(workspaceInvites.accepted, false),
				isNull(workspaceInvites.deletedAt),
				isNull(workspaces.deletedAt)
			)
		)
		.orderBy(desc(workspaceInvites.createdAt));

	return { pendingInvites, user: locals.user };
};
