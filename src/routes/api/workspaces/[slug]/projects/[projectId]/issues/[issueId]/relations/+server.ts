import { json, error } from '@sveltejs/kit';
import { and, eq, isNull } from 'drizzle-orm';
import type { RequestHandler } from './$types';
import { ROLE, type IssueRelationType } from '#lib/constants/plane';
import { db } from '#lib/server/db';
import { issueRelations } from '#lib/server/db/schema';
import { requireProjectAccess } from '#lib/server/permissions';
import { addIssueRelation } from '#lib/server/services/issue';

export const POST: RequestHandler = async ({ locals, params, request }) => {
	if (!locals.user) throw error(401, 'Unauthorized');
	const { workspace, project } = await requireProjectAccess(
		locals.user.id,
		params.slug,
		params.projectId,
		[ROLE.ADMIN, ROLE.MEMBER]
	);

	const body = (await request.json()) as {
		relatedIssueId?: string;
		relationType?: IssueRelationType;
	};
	if (!body.relatedIssueId || !body.relationType) {
		throw error(400, 'relatedIssueId and relationType are required');
	}
	if (body.relatedIssueId === params.issueId) {
		throw error(400, 'Cannot relate an issue to itself');
	}

	const relation = await addIssueRelation({
		workspaceId: workspace.id,
		projectId: project.id,
		issueId: params.issueId,
		relatedIssueId: body.relatedIssueId,
		relationType: body.relationType
	});

	return json({ relation }, { status: 201 });
};

export const DELETE: RequestHandler = async ({ locals, params, request }) => {
	if (!locals.user) throw error(401, 'Unauthorized');
	const { project } = await requireProjectAccess(
		locals.user.id,
		params.slug,
		params.projectId,
		[ROLE.ADMIN, ROLE.MEMBER]
	);
	const body = (await request.json()) as { relationId?: string };
	if (!body.relationId) throw error(400, 'relationId is required');

	await db
		.update(issueRelations)
		.set({ deletedAt: new Date() })
		.where(
			and(
				eq(issueRelations.id, body.relationId),
				eq(issueRelations.projectId, project.id),
				isNull(issueRelations.deletedAt)
			)
		);

	return json({ deleted: true });
};
