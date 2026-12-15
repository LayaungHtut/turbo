import { json, error } from '@sveltejs/kit';
import { and, eq, isNull } from 'drizzle-orm';
import type { RequestHandler } from './$types';
import { ROLE } from '#lib/constants/plane';
import { db } from '#lib/server/db';
import { deployBoards } from '#lib/server/db/schema';
import { requireProjectAccess } from '#lib/server/permissions';

export const GET: RequestHandler = async ({ locals, params }) => {
	if (!locals.user) throw error(401, 'Unauthorized');
	const { project } = await requireProjectAccess(locals.user.id, params.slug, params.projectId);
	const [board] = await db
		.select()
		.from(deployBoards)
		.where(and(eq(deployBoards.projectId, project.id), isNull(deployBoards.deletedAt)))
		.limit(1);

	return json({ deployBoard: board ?? null });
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
		isPublished?: boolean;
		isVotesEnabled?: boolean;
		isCommentsEnabled?: boolean;
	};

	const [existing] = await db
		.select()
		.from(deployBoards)
		.where(and(eq(deployBoards.projectId, project.id), isNull(deployBoards.deletedAt)))
		.limit(1);

	if (existing) {
		const [updated] = await db
			.update(deployBoards)
			.set({
				isPublished: body.isPublished ?? existing.isPublished,
				isVotesEnabled: body.isVotesEnabled ?? existing.isVotesEnabled,
				isCommentsEnabled: body.isCommentsEnabled ?? existing.isCommentsEnabled,
				updatedAt: new Date()
			})
			.where(eq(deployBoards.id, existing.id))
			.returning();
		return json({ deployBoard: updated });
	}

	const [created] = await db
		.insert(deployBoards)
		.values({
			workspaceId: workspace.id,
			projectId: project.id,
			isPublished: body.isPublished ?? true,
			isVotesEnabled: body.isVotesEnabled ?? true,
			isCommentsEnabled: body.isCommentsEnabled ?? false
		})
		.returning();

	return json({ deployBoard: created }, { status: 201 });
};
