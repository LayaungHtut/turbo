import { json, error } from '@sveltejs/kit';
import { and, desc, eq, isNull } from 'drizzle-orm';
import type { RequestHandler } from './$types';
import { ROLE } from '#lib/constants/plane';
import { db } from '#lib/server/db';
import { webhookLogs, webhooks } from '#lib/server/db/schema';
import { requireWorkspaceAccess } from '#lib/server/permissions';
import { generateWebhookSecret, isSafeWebhookUrl } from '#lib/server/services/platform';

export const GET: RequestHandler = async ({ locals, params }) => {
	if (!locals.user) throw error(401, 'Unauthorized');
	const { workspace } = await requireWorkspaceAccess(locals.user.id, params.slug, [ROLE.ADMIN]);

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
			.limit(30)
	]);

	return json({ webhooks: hooks, logs });
};

export const POST: RequestHandler = async ({ locals, params, request }) => {
	if (!locals.user) throw error(401, 'Unauthorized');
	const { workspace } = await requireWorkspaceAccess(locals.user.id, params.slug, [ROLE.ADMIN]);

	const body = (await request.json()) as {
		url?: string;
		issue?: boolean;
		cycle?: boolean;
		module?: boolean;
		issueComment?: boolean;
	};
	if (!body.url?.trim() || !isSafeWebhookUrl(body.url.trim())) {
		throw error(400, 'A valid public HTTP(S) webhook URL is required');
	}

	const [created] = await db
		.insert(webhooks)
		.values({
			workspaceId: workspace.id,
			url: body.url.trim(),
			secretKey: generateWebhookSecret(),
			issue: body.issue ?? true,
			cycle: body.cycle ?? true,
			module: body.module ?? true,
			issueComment: body.issueComment ?? true,
			createdById: locals.user.id
		})
		.returning();

	return json({ webhook: created }, { status: 201 });
};

export const DELETE: RequestHandler = async ({ locals, params, request }) => {
	if (!locals.user) throw error(401, 'Unauthorized');
	const { workspace } = await requireWorkspaceAccess(locals.user.id, params.slug, [ROLE.ADMIN]);
	const body = (await request.json()) as { id?: string };
	if (!body.id) throw error(400, 'Webhook id is required');

	await db
		.update(webhooks)
		.set({ deletedAt: new Date(), isActive: false })
		.where(and(eq(webhooks.id, body.id), eq(webhooks.workspaceId, workspace.id)));

	return json({ deleted: true });
};
