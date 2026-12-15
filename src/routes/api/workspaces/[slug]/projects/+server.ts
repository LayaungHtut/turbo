import { json, error } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { ROLE } from '#lib/constants/plane';
import { requireWorkspaceAccess } from '#lib/server/permissions';
import { createProject, listWorkspaceProjects } from '#lib/server/services/workspace';

export const GET: RequestHandler = async ({ locals, params }) => {
	if (!locals.user) throw error(401, 'Unauthorized');
	const { workspace } = await requireWorkspaceAccess(locals.user.id, params.slug);
	const projects = await listWorkspaceProjects(workspace.id, locals.user.id);
	return json({ projects });
};

export const POST: RequestHandler = async ({ locals, params, request }) => {
	if (!locals.user) throw error(401, 'Unauthorized');
	const { workspace } = await requireWorkspaceAccess(locals.user.id, params.slug, [
		ROLE.ADMIN,
		ROLE.MEMBER
	]);

	const body = (await request.json()) as {
		name?: string;
		identifier?: string;
		description?: string;
		emoji?: string;
		network?: number;
	};

	if (!body.name?.trim() || !body.identifier?.trim()) {
		throw error(400, 'Project name and identifier are required');
	}

	try {
		const project = await createProject({
			workspaceId: workspace.id,
			userId: locals.user.id,
			name: body.name,
			identifier: body.identifier,
			description: body.description,
			emoji: body.emoji,
			network: body.network
		});
		return json({ project }, { status: 201 });
	} catch (e) {
		throw error(400, e instanceof Error ? e.message : 'Unable to create project');
	}
};
