import { json, error } from '@sveltejs/kit';
import { and, desc, eq, isNull } from 'drizzle-orm';
import type { RequestHandler } from './$types';
import { ROLE, type Priority } from '#lib/constants/plane';
import { db } from '#lib/server/db';
import { issues, projects } from '#lib/server/db/schema';
import { requireProjectAccess, requireWorkspaceAccess } from '#lib/server/permissions';
import { createIssue } from '#lib/server/services/issue';

export const GET: RequestHandler = async ({ locals, params }) => {
	if (!locals.user) throw error(401, 'Unauthorized');
	const { workspace } = await requireWorkspaceAccess(locals.user.id, params.slug);

	const drafts = await db
		.select({
			id: issues.id,
			projectId: issues.projectId,
			projectName: projects.name,
			projectIdentifier: projects.identifier,
			sequenceId: issues.sequenceId,
			name: issues.name,
			priority: issues.priority,
			createdAt: issues.createdAt
		})
		.from(issues)
		.innerJoin(projects, eq(issues.projectId, projects.id))
		.where(
			and(
				eq(issues.workspaceId, workspace.id),
				eq(issues.createdById, locals.user.id),
				eq(issues.isDraft, true),
				isNull(issues.deletedAt)
			)
		)
		.orderBy(desc(issues.createdAt));

	return json({ drafts });
};

export const POST: RequestHandler = async ({ locals, params, request }) => {
	if (!locals.user) throw error(401, 'Unauthorized');
	const body = (await request.json()) as {
		projectId?: string;
		name?: string;
		priority?: Priority;
		descriptionHtml?: string;
	};
	if (!body.projectId || !body.name?.trim()) {
		throw error(400, 'projectId and name are required');
	}

	const { workspace, project } = await requireProjectAccess(
		locals.user.id,
		params.slug,
		body.projectId,
		[ROLE.ADMIN, ROLE.MEMBER]
	);

	const created = await createIssue({
		workspaceId: workspace.id,
		projectId: project.id,
		actorId: locals.user.id,
		name: body.name,
		priority: body.priority,
		descriptionHtml: body.descriptionHtml
	});

	const [draft] = await db
		.update(issues)
		.set({ isDraft: true })
		.where(eq(issues.id, created.id))
		.returning();

	return json({ draft }, { status: 201 });
};

export const PATCH: RequestHandler = async ({ locals, params, request }) => {
	if (!locals.user) throw error(401, 'Unauthorized');
	const { workspace } = await requireWorkspaceAccess(locals.user.id, params.slug);
	const body = (await request.json()) as { id?: string; publish?: boolean };
	if (!body.id) throw error(400, 'Draft id is required');

	const [published] = await db
		.update(issues)
		.set({ isDraft: false, updatedAt: new Date(), updatedById: locals.user.id })
		.where(
			and(
				eq(issues.id, body.id),
				eq(issues.workspaceId, workspace.id),
				eq(issues.createdById, locals.user.id),
				eq(issues.isDraft, true),
				isNull(issues.deletedAt)
			)
		)
		.returning();

	if (!published) throw error(404, 'Draft not found');
	return json({ issue: published });
};

export const DELETE: RequestHandler = async ({ locals, params, request }) => {
	if (!locals.user) throw error(401, 'Unauthorized');
	const { workspace } = await requireWorkspaceAccess(locals.user.id, params.slug);
	const body = (await request.json()) as { id?: string };
	if (!body.id) throw error(400, 'Draft id is required');

	await db
		.update(issues)
		.set({ deletedAt: new Date() })
		.where(
			and(
				eq(issues.id, body.id),
				eq(issues.workspaceId, workspace.id),
				eq(issues.createdById, locals.user.id),
				eq(issues.isDraft, true)
			)
		);

	return json({ deleted: true });
};
