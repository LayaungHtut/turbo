import { json, error } from '@sveltejs/kit';
import { and, eq, isNull } from 'drizzle-orm';
import type { RequestHandler } from './$types';
import { ROLE, type Priority } from '#lib/constants/plane';
import { db } from '#lib/server/db';
import { issues } from '#lib/server/db/schema';
import { isIssueHiddenFromGuest, requireProjectAccess } from '#lib/server/permissions';
import { publishProjectEvent } from '#lib/server/realtime';
import { getIssueDetail, updateIssue } from '#lib/server/services/issue';

export const GET: RequestHandler = async ({ locals, params }) => {
	if (!locals.user) throw error(401, 'Unauthorized');
	const { project, projectMembership, workspaceMembership } = await requireProjectAccess(
		locals.user.id,
		params.slug,
		params.projectId
	);

	const [issue] = await db
		.select()
		.from(issues)
		.where(
			and(
				eq(issues.id, params.issueId),
				eq(issues.projectId, project.id),
				isNull(issues.deletedAt)
			)
		)
		.limit(1);

	if (!issue) throw error(404, 'Work item not found');

	if (
		isIssueHiddenFromGuest({
			projectRole: projectMembership.role,
			workspaceRole: workspaceMembership.role,
			guestViewAllFeatures: project.guestViewAllFeatures,
			issueCreatedById: issue.createdById,
			userId: locals.user.id
		})
	) {
		throw error(403, 'You do not have permission to view this work item');
	}

	const detail = await getIssueDetail(project.id, issue.id);
	return json({ issue, ...detail });
};

export const PATCH: RequestHandler = async ({ locals, params, request }) => {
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
		stateId?: string | null;
		priority?: Priority;
		startDate?: string | null;
		targetDate?: string | null;
		point?: number | null;
		sortOrder?: number;
		parentId?: string | null;
		assigneeIds?: string[];
		labelIds?: string[];
	};

	const updated = await updateIssue({
		workspaceId: workspace.id,
		projectId: project.id,
		issueId: params.issueId,
		actorId: locals.user.id,
		patch: body
	});

	if (!updated) throw error(404, 'Work item not found');
	publishProjectEvent({
		type: 'issue.updated',
		projectId: project.id,
		issueId: updated.id,
		actorId: locals.user.id,
		payload: body
	});
	return json({ issue: updated });
};

export const DELETE: RequestHandler = async ({ locals, params }) => {
	if (!locals.user) throw error(401, 'Unauthorized');
	const { project } = await requireProjectAccess(
		locals.user.id,
		params.slug,
		params.projectId,
		[ROLE.ADMIN, ROLE.MEMBER]
	);

	const [deleted] = await db
		.update(issues)
		.set({ deletedAt: new Date(), updatedById: locals.user.id })
		.where(
			and(
				eq(issues.id, params.issueId),
				eq(issues.projectId, project.id),
				isNull(issues.deletedAt)
			)
		)
		.returning({ id: issues.id });

	if (!deleted) throw error(404, 'Work item not found');
	publishProjectEvent({
		type: 'issue.deleted',
		projectId: project.id,
		issueId: deleted.id,
		actorId: locals.user.id
	});
	return json({ deleted: true, id: deleted.id });
};
