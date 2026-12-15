import { json, error } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { requireWorkspaceAccess } from '#lib/server/permissions';
import { getWorkspaceAnalytics } from '#lib/server/services/platform';

export const GET: RequestHandler = async ({ locals, params }) => {
	if (!locals.user) throw error(401, 'Unauthorized');
	const { workspace } = await requireWorkspaceAccess(locals.user.id, params.slug);
	const analytics = await getWorkspaceAnalytics(workspace.id);
	return json(analytics);
};
