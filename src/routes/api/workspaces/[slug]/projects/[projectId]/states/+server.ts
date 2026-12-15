import { json, error } from '@sveltejs/kit';
import { and, asc, eq, isNull, max, ne } from 'drizzle-orm';
import type { RequestHandler } from './$types';
import { ROLE, STATE_GROUP, type StateGroup } from '#lib/constants/plane';
import { db } from '#lib/server/db';
import { states } from '#lib/server/db/schema';
import { requireProjectAccess } from '#lib/server/permissions';
import { slugify } from '#lib/utils/ordering';

export const GET: RequestHandler = async ({ locals, params }) => {
	if (!locals.user) throw error(401, 'Unauthorized');
	const { project } = await requireProjectAccess(locals.user.id, params.slug, params.projectId);
	const list = await db
		.select()
		.from(states)
		.where(
			and(
				eq(states.projectId, project.id),
				ne(states.group, STATE_GROUP.TRIAGE),
				isNull(states.deletedAt)
			)
		)
		.orderBy(asc(states.sequence));
	return json({ states: list });
};

export const POST: RequestHandler = async ({ locals, params, request }) => {
	if (!locals.user) throw error(401, 'Unauthorized');
	const { workspace, project } = await requireProjectAccess(
		locals.user.id,
		params.slug,
		params.projectId,
		[ROLE.ADMIN]
	);
	const body = (await request.json()) as {
		name?: string;
		color?: string;
		group?: StateGroup;
		description?: string;
	};
	if (!body.name?.trim()) throw error(400, 'State name is required');

	const [maxSeq] = await db
		.select({ largest: max(states.sequence) })
		.from(states)
		.where(and(eq(states.projectId, project.id), isNull(states.deletedAt)));

	const [created] = await db
		.insert(states)
		.values({
			workspaceId: workspace.id,
			projectId: project.id,
			name: body.name.trim(),
			slug: slugify(body.name),
			color: body.color || '#6366F1',
			group: body.group ?? STATE_GROUP.UNSTARTED,
			description: body.description?.trim() ?? '',
			sequence: (maxSeq?.largest ?? 50000) + 15000
		})
		.returning();

	return json({ state: created }, { status: 201 });
};

export const DELETE: RequestHandler = async ({ locals, params, request }) => {
	if (!locals.user) throw error(401, 'Unauthorized');
	const { project } = await requireProjectAccess(
		locals.user.id,
		params.slug,
		params.projectId,
		[ROLE.ADMIN]
	);
	const body = (await request.json()) as { id?: string };
	if (!body.id) throw error(400, 'State id is required');

	await db
		.update(states)
		.set({ deletedAt: new Date() })
		.where(and(eq(states.id, body.id), eq(states.projectId, project.id)));

	return json({ deleted: true });
};
