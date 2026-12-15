import { json, error } from '@sveltejs/kit';
import { and, eq, isNull } from 'drizzle-orm';
import type { RequestHandler } from './$types';
import { ROLE, type Priority } from '#lib/constants/plane';
import { db } from '#lib/server/db';
import { projects, workspaces } from '#lib/server/db/schema';
import { createIssue, listProjectIssues } from '#lib/server/services/issue';
import { authenticateApiToken, dispatchWorkspaceWebhooks } from '#lib/server/services/platform';

async function resolvePublicProject(request: Request, slug: string, projectId: string) {
	const [workspace] = await db
		.select()
		.from(workspaces)
		.where(and(eq(workspaces.slug, slug), isNull(workspaces.deletedAt)))
		.limit(1);
	if (!workspace) throw error(404, 'Workspace not found');

	const token = await authenticateApiToken(request, workspace.id);
	if (!token) throw error(401, 'Invalid or missing X-API-Key header');

	const [project] = await db
		.select()
		.from(projects)
		.where(
			and(
				eq(projects.id, projectId),
				eq(projects.workspaceId, workspace.id),
				isNull(projects.deletedAt)
			)
		)
		.limit(1);
	if (!project) throw error(404, 'Project not found');

	return { workspace, project, token };
}

export const GET: RequestHandler = async ({ params, request }) => {
	const { project, token } = await resolvePublicProject(request, params.slug, params.projectId);
	const items = await listProjectIssues({
		projectId: project.id,
		userId: token.userId,
		projectRole: ROLE.MEMBER,
		workspaceRole: ROLE.MEMBER,
		guestViewAllFeatures: true
	});
	return json({ results: items });
};

export const POST: RequestHandler = async ({ params, request }) => {
	const { workspace, project, token } = await resolvePublicProject(
		request,
		params.slug,
		params.projectId
	);
	const body = (await request.json()) as {
		name?: string;
		descriptionHtml?: string;
		priority?: Priority;
		stateId?: string | null;
		targetDate?: string | null;
	};
	if (!body.name?.trim()) throw error(400, 'name is required');

	const created = await createIssue({
		workspaceId: workspace.id,
		projectId: project.id,
		actorId: token.userId,
		name: body.name,
		descriptionHtml: body.descriptionHtml,
		priority: body.priority,
		stateId: body.stateId,
		targetDate: body.targetDate
	});

	void dispatchWorkspaceWebhooks({
		workspaceId: workspace.id,
		eventType: 'issue.created',
		payload: { id: created.id, projectId: project.id, name: created.name, sequenceId: created.sequenceId }
	});

	return json({ result: created }, { status: 201 });
};
