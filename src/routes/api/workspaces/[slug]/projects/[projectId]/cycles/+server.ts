import { json, error } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { ROLE } from '#lib/constants/plane';
import { requireProjectAccess } from '#lib/server/permissions';
import { createCycle, listProjectCycles } from '#lib/server/services/planning';

export const GET: RequestHandler = async ({ locals, params }) => {
	if (!locals.user) throw error(401, 'Unauthorized');
	const { project } = await requireProjectAccess(locals.user.id, params.slug, params.projectId);
	const cycles = await listProjectCycles(project.id);
	return json({ cycles });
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
		startDate?: string | null;
		endDate?: string | null;
	};
	if (!body.name?.trim()) throw error(400, 'Cycle name is required');

	const cycle = await createCycle({
		workspaceId: workspace.id,
		projectId: project.id,
		ownedById: locals.user.id,
		name: body.name,
		description: body.description,
		startDate: body.startDate,
		endDate: body.endDate
	});
	return json({ cycle }, { status: 201 });
};
