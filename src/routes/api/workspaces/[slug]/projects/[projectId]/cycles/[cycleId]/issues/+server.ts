import { json, error } from '@sveltejs/kit';
import { and, eq, isNull } from 'drizzle-orm';
import type { RequestHandler } from './$types';
import { ROLE } from '#lib/constants/plane';
import { db } from '#lib/server/db';
import { cycleIssues } from '#lib/server/db/schema';
import { requireProjectAccess } from '#lib/server/permissions';

export const POST: RequestHandler = async ({ locals, params, request }) => {
	if (!locals.user) throw error(401, 'Unauthorized');
	const { workspace, project } = await requireProjectAccess(
		locals.user.id,
		params.slug,
		params.projectId,
		[ROLE.ADMIN, ROLE.MEMBER]
	);
	const body = (await request.json()) as { issueId?: string };
	if (!body.issueId) throw error(400, 'issueId is required');

	const [link] = await db
		.insert(cycleIssues)
		.values({
			workspaceId: workspace.id,
			projectId: project.id,
			cycleId: params.cycleId,
			issueId: body.issueId
		})
		.onConflictDoNothing()
		.returning();

	return json({ link }, { status: 201 });
};

export const DELETE: RequestHandler = async ({ locals, params, request }) => {
	if (!locals.user) throw error(401, 'Unauthorized');
	const { project } = await requireProjectAccess(
		locals.user.id,
		params.slug,
		params.projectId,
		[ROLE.ADMIN, ROLE.MEMBER]
	);
	const body = (await request.json()) as { issueId?: string };
	if (!body.issueId) throw error(400, 'issueId is required');

	await db
		.update(cycleIssues)
		.set({ deletedAt: new Date() })
		.where(
			and(
				eq(cycleIssues.cycleId, params.cycleId),
				eq(cycleIssues.issueId, body.issueId),
				eq(cycleIssues.projectId, project.id),
				isNull(cycleIssues.deletedAt)
			)
		);

	return json({ removed: true });
};
