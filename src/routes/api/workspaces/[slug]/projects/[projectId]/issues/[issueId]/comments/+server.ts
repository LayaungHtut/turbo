import { json, error } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { ROLE } from '#lib/constants/plane';
import { requireProjectAccess } from '#lib/server/permissions';
import { addIssueComment } from '#lib/server/services/issue';

export const POST: RequestHandler = async ({ locals, params, request }) => {
	if (!locals.user) throw error(401, 'Unauthorized');
	const { workspace, project } = await requireProjectAccess(
		locals.user.id,
		params.slug,
		params.projectId,
		[ROLE.ADMIN, ROLE.MEMBER, ROLE.GUEST]
	);

	const body = (await request.json()) as { commentHtml?: string };
	if (!body.commentHtml?.trim()) throw error(400, 'Comment text is required');

	const comment = await addIssueComment({
		workspaceId: workspace.id,
		projectId: project.id,
		issueId: params.issueId,
		actorId: locals.user.id,
		commentHtml: body.commentHtml
	});

	return json(
		{
			comment: {
				id: comment.id,
				commentHtml: comment.commentHtml,
				createdAt: comment.createdAt.toISOString(),
				actor: {
					id: locals.user.id,
					displayName: locals.user.displayName,
					username: locals.user.username,
					avatarUrl: locals.user.avatarUrl
				}
			}
		},
		{ status: 201 }
	);
};
