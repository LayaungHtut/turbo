import type { PageServerLoad } from './$types';
import { listProjectIssues } from '#lib/server/services/issue';

export const load: PageServerLoad = async ({ parent }) => {
	const { user, project, projectRole, workspaceRole } = await parent();

	const issues = await listProjectIssues({
		projectId: project.id,
		userId: user.id,
		projectRole,
		workspaceRole,
		guestViewAllFeatures: project.guestViewAllFeatures
	});

	return { issues };
};
