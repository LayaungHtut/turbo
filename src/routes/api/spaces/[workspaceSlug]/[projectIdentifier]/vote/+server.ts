import { json, error } from '@sveltejs/kit';
import { and, eq, isNull } from 'drizzle-orm';
import type { RequestHandler } from './$types';
import { db } from '#lib/server/db';
import { deployBoards, issueVotes, projects, workspaces } from '#lib/server/db/schema';

export const POST: RequestHandler = async ({ locals, params, request }) => {
	if (!locals.user) throw error(401, 'Sign in to vote on public roadmap items');

	const [workspace] = await db
		.select()
		.from(workspaces)
		.where(and(eq(workspaces.slug, params.workspaceSlug), isNull(workspaces.deletedAt)))
		.limit(1);
	if (!workspace) throw error(404, 'Space not found');

	const [project] = await db
		.select()
		.from(projects)
		.where(
			and(
				eq(projects.workspaceId, workspace.id),
				eq(projects.identifier, params.projectIdentifier.toUpperCase()),
				isNull(projects.deletedAt)
			)
		)
		.limit(1);
	if (!project) throw error(404, 'Space not found');

	const [board] = await db
		.select()
		.from(deployBoards)
		.where(
			and(
				eq(deployBoards.projectId, project.id),
				eq(deployBoards.isPublished, true),
				eq(deployBoards.isVotesEnabled, true),
				isNull(deployBoards.deletedAt)
			)
		)
		.limit(1);
	if (!board) throw error(403, 'Voting is disabled on this board');

	const body = (await request.json()) as { issueId?: string };
	if (!body.issueId) throw error(400, 'issueId is required');

	const [existing] = await db
		.select()
		.from(issueVotes)
		.where(and(eq(issueVotes.issueId, body.issueId), eq(issueVotes.actorId, locals.user.id)))
		.limit(1);

	if (existing) {
		await db.delete(issueVotes).where(eq(issueVotes.id, existing.id));
		return json({ voted: false });
	}

	await db.insert(issueVotes).values({
		workspaceId: workspace.id,
		projectId: project.id,
		issueId: body.issueId,
		actorId: locals.user.id,
		vote: 1
	});

	return json({ voted: true }, { status: 201 });
};
