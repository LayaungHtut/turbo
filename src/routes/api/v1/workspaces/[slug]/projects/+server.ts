import { json, error } from '@sveltejs/kit';
import { and, eq, isNull } from 'drizzle-orm';
import type { RequestHandler } from './$types';
import { db } from '#lib/server/db';
import { projects, workspaces } from '#lib/server/db/schema';
import { authenticateApiToken } from '#lib/server/services/platform';

export const GET: RequestHandler = async ({ params, request }) => {
	const [workspace] = await db
		.select()
		.from(workspaces)
		.where(and(eq(workspaces.slug, params.slug), isNull(workspaces.deletedAt)))
		.limit(1);

	if (!workspace) throw error(404, 'Workspace not found');

	const token = await authenticateApiToken(request, workspace.id);
	if (!token) throw error(401, 'Invalid or missing X-API-Key header');

	const list = await db
		.select({
			id: projects.id,
			name: projects.name,
			identifier: projects.identifier,
			description: projects.description,
			createdAt: projects.createdAt
		})
		.from(projects)
		.where(
			and(
				eq(projects.workspaceId, workspace.id),
				isNull(projects.deletedAt),
				isNull(projects.archivedAt)
			)
		);

	return json({ results: list });
};
