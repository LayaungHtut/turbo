import { json, error } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { createWorkspace, listUserWorkspaces } from '#lib/server/services/workspace';

export const GET: RequestHandler = async ({ locals }) => {
	if (!locals.user) throw error(401, 'Unauthorized');
	const list = await listUserWorkspaces(locals.user.id);
	return json({ workspaces: list });
};

export const POST: RequestHandler = async ({ locals, request }) => {
	if (!locals.user) throw error(401, 'Unauthorized');
	const body = (await request.json()) as { name?: string; slug?: string; timezone?: string };
	if (!body.name?.trim()) throw error(400, 'Workspace name is required');

	try {
		const workspace = await createWorkspace({
			name: body.name,
			slug: body.slug,
			ownerId: locals.user.id,
			timezone: body.timezone
		});
		return json({ workspace }, { status: 201 });
	} catch (e) {
		throw error(400, e instanceof Error ? e.message : 'Unable to create workspace');
	}
};
