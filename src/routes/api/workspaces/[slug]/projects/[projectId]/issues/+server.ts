import { json, error } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { ROLE, type Priority } from '#lib/constants/plane';
import { requireProjectAccess } from '#lib/server/permissions';
import { publishProjectEvent } from '#lib/server/realtime';
import { createIssue, listProjectIssues } from '#lib/server/services/issue';

export const GET: RequestHandler = async ({ locals, params }) => {
	if (!locals.user) throw error(401, 'Unauthorized');
	const { project, projectMembership, workspaceMembership } = await requireProjectAccess(
		locals.user.id,
		params.slug,
		params.projectId
	);

	const issues = await listProjectIssues({
		projectId: project.id,
		userId: locals.user.id,
		projectRole: projectMembership.role,
		workspaceRole: workspaceMembership.role,
		guestViewAllFeatures: project.guestViewAllFeatures
	});

	return json({ issues });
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
		stateId?: string | null;
		priority?: Priority;
		parentId?: string | null;
		startDate?: string | null;
		targetDate?: string | null;
		point?: number | null;
		assigneeIds?: string[];
		labelIds?: string[];
	};

	if (!body.name?.trim()) {
		throw error(400, 'Issue title is required');
	}

	const created = await createIssue({
		workspaceId: workspace.id,
		projectId: project.id,
		actorId: locals.user.id,
		name: body.name,
		descriptionHtml: body.descriptionHtml,
		stateId: body.stateId,
		priority: body.priority,
		parentId: body.parentId,
		startDate: body.startDate,
		targetDate: body.targetDate,
		point: body.point,
		assigneeIds: body.assigneeIds,
		labelIds: body.labelIds
	});

	const hydrated = {
		id: created.id,
		projectId: created.projectId,
		parentId: created.parentId,
		stateId: created.stateId,
		sequenceId: created.sequenceId,
		name: created.name,
		descriptionHtml: created.descriptionHtml,
		priority: created.priority,
		startDate: created.startDate,
		targetDate: created.targetDate,
		point: created.point,
		sortOrder: created.sortOrder,
		completedAt: created.completedAt?.toISOString() ?? null,
		createdById: created.createdById,
		createdAt: created.createdAt.toISOString(),
		updatedAt: created.updatedAt.toISOString(),
		assigneeIds: body.assigneeIds ?? [],
		labelIds: body.labelIds ?? [],
		subIssueCount: 0
	};

	publishProjectEvent({
		type: 'issue.created',
		projectId: project.id,
		issueId: created.id,
		actorId: locals.user.id,
		payload: hydrated
	});

	return json({ issue: hydrated }, { status: 201 });
};
