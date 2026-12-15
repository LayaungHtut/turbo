import { json, error } from '@sveltejs/kit';
import { and, eq, isNull } from 'drizzle-orm';
import type { RequestHandler } from './$types';
import { db } from '#lib/server/db';
import { notifications } from '#lib/server/db/schema';
import { requireWorkspaceAccess } from '#lib/server/permissions';
import { listUserNotifications } from '#lib/server/services/platform';

export const GET: RequestHandler = async ({ locals, params }) => {
	if (!locals.user) throw error(401, 'Unauthorized');
	const { workspace } = await requireWorkspaceAccess(locals.user.id, params.slug);
	const list = await listUserNotifications(workspace.id, locals.user.id);
	return json({ notifications: list });
};

export const PATCH: RequestHandler = async ({ locals, params, request }) => {
	if (!locals.user) throw error(401, 'Unauthorized');
	const { workspace } = await requireWorkspaceAccess(locals.user.id, params.slug);
	const body = (await request.json()) as { id?: string; markAllRead?: boolean };

	if (body.markAllRead) {
		await db
			.update(notifications)
			.set({ readAt: new Date() })
			.where(
				and(
					eq(notifications.workspaceId, workspace.id),
					eq(notifications.receiverId, locals.user.id),
					isNull(notifications.readAt)
				)
			);
		return json({ updated: true });
	}

	if (!body.id) throw error(400, 'Notification id or markAllRead is required');

	await db
		.update(notifications)
		.set({ readAt: new Date() })
		.where(
			and(
				eq(notifications.id, body.id),
				eq(notifications.receiverId, locals.user.id),
				eq(notifications.workspaceId, workspace.id)
			)
		);

	return json({ updated: true });
};
