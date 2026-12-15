import { json, error } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { requireWorkspaceAccess } from '#lib/server/permissions';
import { searchWorkspace } from '#lib/server/services/platform';

export const GET: RequestHandler = async ({ locals, params, url }) => {
	if (!locals.user) throw error(401, 'Unauthorized');
	const { workspace } = await requireWorkspaceAccess(locals.user.id, params.slug);
	const q = url.searchParams.get('q')?.trim() ?? '';
	if (!q) return json({ issues: [], pages: [] });

	const results = await searchWorkspace(workspace.id, q);
	return json(results);
};
