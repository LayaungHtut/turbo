import { and, desc, eq, isNull } from 'drizzle-orm';
import type { PageServerLoad } from './$types';
import { ROLE } from '#lib/constants/plane';
import { db } from '#lib/server/db';
import { webhookLogs, webhooks } from '#lib/server/db/schema';
import { requireWorkspaceAccess } from '#lib/server/permissions';

export const load: PageServerLoad = async ({ parent, params }) => {
	const { user } = await parent();
	const { workspace } = await requireWorkspaceAccess(user.id, params.workspaceSlug, [ROLE.ADMIN]);

	const [hooks, logs] = await Promise.all([
		db
			.select()
			.from(webhooks)
			.where(and(eq(webhooks.workspaceId, workspace.id), isNull(webhooks.deletedAt)))
			.orderBy(desc(webhooks.createdAt)),
		db
			.select()
			.from(webhookLogs)
			.where(eq(webhookLogs.workspaceId, workspace.id))
			.orderBy(desc(webhookLogs.createdAt))
			.limit(20)
	]);

	return { webhooks: hooks, logs };
};
