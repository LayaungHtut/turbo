import { json, error } from '@sveltejs/kit';
import { and, eq, isNull } from 'drizzle-orm';
import type { RequestHandler } from './$types';
import { ROLE, type RoleValue } from '#lib/constants/plane';
import { db } from '#lib/server/db';
import { projectMembers, users, workspaceMembers } from '#lib/server/db/schema';
import { requireProjectAccess } from '#lib/server/permissions';

export const GET: RequestHandler = async ({ locals, params }) => {
	if (!locals.user) throw error(401, 'Unauthorized');
	const { project } = await requireProjectAccess(locals.user.id, params.slug, params.projectId);

	const members = await db
		.select({
			id: projectMembers.id,
			role: projectMembers.role,
			user: {
				id: users.id,
				email: users.email,
				username: users.username,
				displayName: users.displayName,
				avatarUrl: users.avatarUrl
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
		);

	return json({ members });
};

export const POST: RequestHandler = async ({ locals, params, request }) => {
	if (!locals.user) throw error(401, 'Unauthorized');
	const { workspace, project } = await requireProjectAccess(
		locals.user.id,
		params.slug,
		params.projectId,
		[ROLE.ADMIN]
	);

	const body = (await request.json()) as { email?: string; role?: RoleValue };
	const email = body.email?.trim().toLowerCase();
	if (!email) throw error(400, 'Member email is required');

	const role: RoleValue =
		body.role === ROLE.ADMIN || body.role === ROLE.MEMBER || body.role === ROLE.GUEST
			? body.role
			: ROLE.MEMBER;

	const [targetUser] = await db.select().from(users).where(eq(users.email, email)).limit(1);
	if (!targetUser) throw error(404, 'No user found with that email');

	// Ensure workspace membership exists
	await db
		.insert(workspaceMembers)
		.values({
			workspaceId: workspace.id,
			memberId: targetUser.id,
			role,
			isActive: true
		})
		.onConflictDoNothing();

	const [member] = await db
		.insert(projectMembers)
		.values({
			workspaceId: workspace.id,
			projectId: project.id,
			memberId: targetUser.id,
			role,
			isActive: true
		})
		.onConflictDoNothing()
		.returning();

	return json({ member, user: { id: targetUser.id, displayName: targetUser.displayName, email: targetUser.email } }, { status: 201 });
};
