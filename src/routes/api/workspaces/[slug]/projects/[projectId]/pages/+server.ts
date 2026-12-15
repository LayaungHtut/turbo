import { json, error } from '@sveltejs/kit';
import { and, eq, isNull } from 'drizzle-orm';
import type { RequestHandler } from './$types';
import { ROLE } from '#lib/constants/plane';
import { db } from '#lib/server/db';
import { pages } from '#lib/server/db/schema';
import { requireProjectAccess } from '#lib/server/permissions';
import { createPage, listProjectPages } from '#lib/server/services/planning';
import { stripHtmlTags } from '#lib/utils/ordering';

export const GET: RequestHandler = async ({ locals, params }) => {
	if (!locals.user) throw error(401, 'Unauthorized');
	const { project } = await requireProjectAccess(locals.user.id, params.slug, params.projectId);
	const list = await listProjectPages(project.id, locals.user.id);
	return json({ pages: list });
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
		descriptionHtml?: string;
		access?: number;
	};

	const page = await createPage({
		workspaceId: workspace.id,
		projectId: project.id,
		ownedById: locals.user.id,
		name: body.name,
		descriptionHtml: body.descriptionHtml,
		access: body.access
	});
	return json({ page }, { status: 201 });
};

export const PATCH: RequestHandler = async ({ locals, params, request }) => {
	if (!locals.user) throw error(401, 'Unauthorized');
	const { project } = await requireProjectAccess(
		locals.user.id,
		params.slug,
		params.projectId,
		[ROLE.ADMIN, ROLE.MEMBER]
	);
	const body = (await request.json()) as {
		id?: string;
		name?: string;
		descriptionHtml?: string;
		isLocked?: boolean;
	};
	if (!body.id) throw error(400, 'Page id is required');

	const patch: Partial<typeof pages.$inferInsert> = { updatedAt: new Date() };
	if (body.name !== undefined) patch.name = body.name;
	if (body.descriptionHtml !== undefined) {
		patch.descriptionHtml = body.descriptionHtml;
		patch.descriptionStripped = stripHtmlTags(body.descriptionHtml) || null;
	}
	if (body.isLocked !== undefined) patch.isLocked = body.isLocked;

	const [updated] = await db
		.update(pages)
		.set(patch)
		.where(and(eq(pages.id, body.id), eq(pages.projectId, project.id), isNull(pages.deletedAt)))
		.returning();

	if (!updated) throw error(404, 'Page not found');
	return json({ page: updated });
};
