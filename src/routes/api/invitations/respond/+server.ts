import { json, error } from '@sveltejs/kit';
import { and, eq, isNull } from 'drizzle-orm';
import type { RequestHandler } from './$types';
import { PROJECT_NETWORK } from '#lib/constants/plane';
import { db } from '#lib/server/db';
import {
	projectMembers,
	projects,
	workspaceInvites,
	workspaceMembers
} from '#lib/server/db/schema';

export const POST: RequestHandler = async ({ locals, request }) => {
	if (!locals.user) throw error(401, 'Unauthorized');

	const body = (await request.json()) as { inviteId?: string; accept?: boolean };
	if (!body.inviteId || typeof body.accept !== 'boolean') {
		throw error(400, 'inviteId and accept boolean are required');
	}

	const [invite] = await db
		.select()
		.from(workspaceInvites)
		.where(
			and(
				eq(workspaceInvites.id, body.inviteId),
				eq(workspaceInvites.email, locals.user.email.toLowerCase()),
				eq(workspaceInvites.accepted, false),
				isNull(workspaceInvites.deletedAt)
			)
		)
		.limit(1);

	if (!invite) throw error(404, 'Invitation not found');

	if (!body.accept) {
		await db
			.update(workspaceInvites)
			.set({ deletedAt: new Date(), respondedAt: new Date() })
			.where(eq(workspaceInvites.id, invite.id));
		return json({ declined: true });
	}

	await db
		.insert(workspaceMembers)
		.values({
			workspaceId: invite.workspaceId,
			memberId: locals.user.id,
			role: invite.role,
			isActive: true
		})
		.onConflictDoNothing();

	// Auto-join public projects in the workspace
	const publicProjects = await db
		.select({ id: projects.id })
		.from(projects)
		.where(
			and(
				eq(projects.workspaceId, invite.workspaceId),
				eq(projects.network, PROJECT_NETWORK.PUBLIC),
				isNull(projects.deletedAt)
			)
		);

	if (publicProjects.length > 0) {
		await db
			.insert(projectMembers)
			.values(
				publicProjects.map((p) => ({
					workspaceId: invite.workspaceId,
					projectId: p.id,
					memberId: locals.user!.id,
					role: invite.role,
					isActive: true
				}))
			)
			.onConflictDoNothing();
	}

	await db
		.update(workspaceInvites)
		.set({ accepted: true, respondedAt: new Date() })
		.where(eq(workspaceInvites.id, invite.id));

	return json({ accepted: true, workspaceId: invite.workspaceId });
};
