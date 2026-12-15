import { json, error } from '@sveltejs/kit';
import { and, eq, isNull } from 'drizzle-orm';
import type { RequestHandler } from './$types';
import { ROLE, type DisplayFilters, type IssueFilters } from '#lib/constants/plane';
import { db } from '#lib/server/db';
import { issueViews } from '#lib/server/db/schema';
import { requireProjectAccess } from '#lib/server/permissions';
import { listProjectViews } from '#lib/server/services/planning';

export const GET: RequestHandler = async ({ locals, params }) => {
	if (!locals.user) throw error(401, 'Unauthorized');
	const { project } = await requireProjectAccess(locals.user.id, params.slug, params.projectId);
	const views = await listProjectViews(project.id, locals.user.id);
	return json({ views });
};

export const POST: RequestHandler = async ({ locals, params, request }) => {
	if (!locals.user) throw error(401, 'Unauthorized');
	const { workspace, project } = await requireProjectAccess(
		locals.user.id,
		params.slug,
		params.projectId,
		[ROLE.ADMIN, ROLE.MEMBER]
	);
	const body = (await request.json()) as {
		name?: string;
		description?: string;
		filters?: IssueFilters;
		displayFilters?: DisplayFilters;
		access?: number;
	};
	if (!body.name?.trim()) throw error(400, 'View name is required');

	const [view] = await db
		.insert(issueViews)
		.values({
			workspaceId: workspace.id,
			projectId: project.id,
			ownedById: locals.user.id,
			name: body.name.trim(),
			description: body.description?.trim() ?? '',
			filters: body.filters ?? {},
			displayFilters: body.displayFilters ?? null,
			access: body.access ?? 1
		})
		.returning();

	return json({ view }, { status: 201 });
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
	if (!body.id) throw error(400, 'View id is required');

	await db
		.update(issueViews)
		.set({ deletedAt: new Date() })
		.where(
			and(
				eq(issueViews.id, body.id),
				eq(issueViews.projectId, project.id),
				isNull(issueViews.deletedAt)
			)
		);

	return json({ deleted: true });
};
