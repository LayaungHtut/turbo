import { error } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { requireProjectAccess } from '#lib/server/permissions';
import { listProjectIssues, listProjectMetadata } from '#lib/server/services/issue';
import { issuesToCsv } from '#lib/utils/export';

export const GET: RequestHandler = async ({ locals, params }) => {
	if (!locals.user) throw error(401, 'Unauthorized');
	const { project, projectMembership, workspaceMembership } = await requireProjectAccess(
		locals.user.id,
		params.slug,
		params.projectId
	);

	const [projectIssues, { states }] = await Promise.all([
		listProjectIssues({
			projectId: project.id,
			userId: locals.user.id,
			projectRole: projectMembership.role,
			workspaceRole: workspaceMembership.role,
			guestViewAllFeatures: project.guestViewAllFeatures
		}),
		listProjectMetadata(project.id)
	]);

	const stateNameById = new Map(states.map((s) => [s.id, s.name]));
	const csv = issuesToCsv(
		projectIssues.map((i) => ({
			key: `${project.identifier}-${i.sequenceId}`,
			name: i.name,
			state: (i.stateId && stateNameById.get(i.stateId)) || '',
			priority: i.priority,
			startDate: i.startDate,
			targetDate: i.targetDate,
			point: i.point,
			createdAt: i.createdAt
		}))
	);

	return new Response(csv, {
		headers: {
			'Content-Type': 'text/csv; charset=utf-8',
			'Content-Disposition': `attachment; filename="${project.identifier.toLowerCase()}-work-items.csv"`
		}
	});
};
