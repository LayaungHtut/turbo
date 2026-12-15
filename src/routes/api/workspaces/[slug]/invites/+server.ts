import { randomBytes } from 'node:crypto';
import { json, error } from '@sveltejs/kit';
import { and, desc, eq, isNull } from 'drizzle-orm';
import type { RequestHandler } from './$types';
import { ROLE, type RoleValue } from '#lib/constants/plane';
import { db } from '#lib/server/db';
import { workspaceInvites } from '#lib/server/db/schema';
import { requireWorkspaceAccess } from '#lib/server/permissions';

export const GET: RequestHandler = async ({ locals, params }) => {
	if (!locals.user) throw error(401, 'Unauthorized');
	const { workspace } = await requireWorkspaceAccess(locals.user.id, params.slug, [ROLE.ADMIN]);

	const invites = await db
		.select()
		.from(workspaceInvites)
		.where(
			and(
				eq(workspaceInvites.workspaceId, workspace.id),
				eq(workspaceInvites.accepted, false),
				isNull(workspaceInvites.deletedAt)
			)
		)
		.orderBy(desc(workspaceInvites.createdAt));

	return json({ invites });
};

export const POST: RequestHandler = async ({ locals, params, request }) => {
	if (!locals.user) throw error(401, 'Unauthorized');
	const { workspace } = await requireWorkspaceAccess(locals.user.id, params.slug, [ROLE.ADMIN]);

	const body = (await request.json()) as { email?: string; role?: RoleValue };
	const email = body.email?.trim().toLowerCase();
	if (!email || !email.includes('@')) throw error(400, 'A valid email is required');

	const role: RoleValue =
		body.role === ROLE.ADMIN || body.role === ROLE.MEMBER || body.role === ROLE.GUEST
			? body.role
			: ROLE.MEMBER;

	const token = randomBytes(24).toString('base64url');

	const [invite] = await db
		.insert(workspaceInvites)
		.values({
			workspaceId: workspace.id,
			email,
			role,
			token,
			invitedById: locals.user.id
		})
		.onConflictDoNothing()
		.returning();

	if (!invite) throw error(409, 'An active invitation already exists for this email');
	return json({ invite }, { status: 201 });
};

export const DELETE: RequestHandler = async ({ locals, params, request }) => {
	if (!locals.user) throw error(401, 'Unauthorized');
	const { workspace } = await requireWorkspaceAccess(locals.user.id, params.slug, [ROLE.ADMIN]);
	const body = (await request.json()) as { id?: string };
	if (!body.id) throw error(400, 'Invite id is required');

	await db
		.update(workspaceInvites)
		.set({ deletedAt: new Date() })
		.where(
			and(eq(workspaceInvites.id, body.id), eq(workspaceInvites.workspaceId, workspace.id))
		);

	return json({ deleted: true });
};
