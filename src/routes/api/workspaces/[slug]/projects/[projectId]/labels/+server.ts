import { json, error } from '@sveltejs/kit';
import { and, asc, eq, isNull } from 'drizzle-orm';
import type { RequestHandler } from './$types';
import { ROLE } from '#lib/constants/plane';
import { db } from '#lib/server/db';
import { labels } from '#lib/server/db/schema';
import { requireProjectAccess } from '#lib/server/permissions';

export const GET: RequestHandler = async ({ locals, params }) => {
	if (!locals.user) throw error(401, 'Unauthorized');
	const { project } = await requireProjectAccess(locals.user.id, params.slug, params.projectId);
	const list = await db
		.select()
		.from(labels)
		.where(and(eq(labels.projectId, project.id), isNull(labels.deletedAt)))
		.orderBy(asc(labels.name));
	return json({ labels: list });
};

export const POST: RequestHandler = async ({ locals, params, request }) => {
	if (!locals.user) throw error(401, 'Unauthorized');
	const { workspace, project } = await requireProjectAccess(
		locals.user.id,
		params.slug,
		params.projectId,
		[ROLE.ADMIN, ROLE.MEMBER]
	);
	const body = (await request.json()) as { name?: string; color?: string; description?: string };
	if (!body.name?.trim()) throw error(400, 'Label name is required');

	const [label] = await db
		.insert(labels)
		.values({
			workspaceId: workspace.id,
			projectId: project.id,
			name: body.name.trim(),
			color: body.color || '#6366F1',
			description: body.description?.trim() ?? ''
		})
		.returning();

	return json({ label }, { status: 201 });
};

export const DELETE: RequestHandler = async ({ locals, params, request }) => {
	if (!locals.user) throw error(401, 'Unauthorized');
	const { project } = await requireProjectAccess(
		locals.user.id,
		params.slug,
		params.projectId,
		[ROLE.ADMIN, ROLE.MEMBER]
	);
	const body = (await request.json()) as { id?: string };
	if (!body.id) throw error(400, 'Label id is required');

	await db
		.update(labels)
		.set({ deletedAt: new Date() })
		.where(and(eq(labels.id, body.id), eq(labels.projectId, project.id)));

	return json({ deleted: true });
};
