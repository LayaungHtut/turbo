import { redirect } from '@sveltejs/kit';
import type { LayoutServerLoad } from './$types';
import { requireWorkspaceAccess } from '#lib/server/permissions';
import { listUserWorkspaces, listWorkspaceProjects } from '#lib/server/services/workspace';

export const load: LayoutServerLoad = async ({ locals, params }) => {
	if (!locals.user) throw redirect(303, '/sign-in');

	const { workspace, membership } = await requireWorkspaceAccess(
		locals.user.id,
		params.workspaceSlug
	);
	const [workspaces, projects] = await Promise.all([
		listUserWorkspaces(locals.user.id),
		listWorkspaceProjects(workspace.id, locals.user.id)
	]);

	return {
		user: locals.user,
		workspace,
		workspaceRole: membership.role,
		workspaces,
		projects
	};
};
