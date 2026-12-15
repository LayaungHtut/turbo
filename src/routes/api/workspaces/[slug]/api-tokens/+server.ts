import { json, error } from '@sveltejs/kit';
import { and, desc, eq } from 'drizzle-orm';
import type { RequestHandler } from './$types';
import { ROLE } from '#lib/constants/plane';
import { db } from '#lib/server/db';
import { apiTokens } from '#lib/server/db/schema';
import { requireWorkspaceAccess } from '#lib/server/permissions';
import { generateApiTokenValue } from '#lib/server/services/platform';

export const GET: RequestHandler = async ({ locals, params }) => {
	if (!locals.user) throw error(401, 'Unauthorized');
	const { workspace } = await requireWorkspaceAccess(locals.user.id, params.slug, [
		ROLE.ADMIN,
		ROLE.MEMBER
	]);

	const tokens = await db
		.select({
			id: apiTokens.id,
			label: apiTokens.label,
			description: apiTokens.description,
			tokenPrefix: apiTokens.tokenPrefix,
			isActive: apiTokens.isActive,
			lastUsedAt: apiTokens.lastUsedAt,
			createdAt: apiTokens.createdAt
		})
		.from(apiTokens)
		.where(and(eq(apiTokens.workspaceId, workspace.id), eq(apiTokens.userId, locals.user.id)))
		.orderBy(desc(apiTokens.createdAt));

	return json({ tokens });
};

export const POST: RequestHandler = async ({ locals, params, request }) => {
	if (!locals.user) throw error(401, 'Unauthorized');
	const { workspace } = await requireWorkspaceAccess(locals.user.id, params.slug, [
		ROLE.ADMIN,
		ROLE.MEMBER
	]);

	const body = (await request.json()) as { label?: string; description?: string };
	if (!body.label?.trim()) throw error(400, 'Token label is required');

	const { raw, prefix, hash } = generateApiTokenValue();

	const [created] = await db
		.insert(apiTokens)
		.values({
			workspaceId: workspace.id,
			userId: locals.user.id,
			label: body.label.trim(),
			description: body.description?.trim() ?? '',
			tokenPrefix: prefix,
			tokenHash: hash
		})
		.returning({
			id: apiTokens.id,
			label: apiTokens.label,
			tokenPrefix: apiTokens.tokenPrefix,
			createdAt: apiTokens.createdAt
		});

	// Raw token is only returned once upon creation
	return json({ token: created, rawToken: raw }, { status: 201 });
};

export const DELETE: RequestHandler = async ({ locals, params, request }) => {
	if (!locals.user) throw error(401, 'Unauthorized');
	const { workspace } = await requireWorkspaceAccess(locals.user.id, params.slug, [
		ROLE.ADMIN,
		ROLE.MEMBER
	]);
	const body = (await request.json()) as { id?: string };
	if (!body.id) throw error(400, 'Token id is required');

	await db
		.delete(apiTokens)
		.where(
			and(
				eq(apiTokens.id, body.id),
				eq(apiTokens.workspaceId, workspace.id),
				eq(apiTokens.userId, locals.user.id)
			)
		);

	return json({ deleted: true });
};
