import { redirect } from '@sveltejs/kit';
import type { LayoutServerLoad } from './$types';
import { requireProjectAccess } from '#lib/server/permissions';
import { listProjectMetadata } from '#lib/server/services/issue';

export const load: LayoutServerLoad = async ({ locals, params }) => {
	if (!locals.user) throw redirect(303, '/sign-in');

	const { project, projectMembership, workspaceMembership } = await requireProjectAccess(
		locals.user.id,
		params.workspaceSlug,
		params.projectId
	);

	const { states, labels } = await listProjectMetadata(project.id);

	return {
		project,
		projectRole: projectMembership.role,
		workspaceRole: workspaceMembership.role,
		states,
		labels
	};
};
