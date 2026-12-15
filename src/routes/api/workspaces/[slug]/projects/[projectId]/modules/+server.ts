import { json, error } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { ROLE, type ModuleStatus } from '#lib/constants/plane';
import { requireProjectAccess } from '#lib/server/permissions';
import { createModule, listProjectModules } from '#lib/server/services/planning';

export const GET: RequestHandler = async ({ locals, params }) => {
	if (!locals.user) throw error(401, 'Unauthorized');
	const { project } = await requireProjectAccess(locals.user.id, params.slug, params.projectId);
	const modules = await listProjectModules(project.id);
	return json({ modules });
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
		description?: string;
		status?: ModuleStatus;
		startDate?: string | null;
		targetDate?: string | null;
	};
	if (!body.name?.trim()) throw error(400, 'Module name is required');

	const mod = await createModule({
		workspaceId: workspace.id,
		projectId: project.id,
		leadId: locals.user.id,
		name: body.name,
		description: body.description,
		status: body.status,
		startDate: body.startDate,
		targetDate: body.targetDate
	});
	return json({ module: mod }, { status: 201 });
};
