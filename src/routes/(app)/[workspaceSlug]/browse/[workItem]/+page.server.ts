import { error, redirect } from '@sveltejs/kit';
import { and, eq, isNull } from 'drizzle-orm';
import type { PageServerLoad } from './$types';
import { db } from '#lib/server/db';
import { issues, projects } from '#lib/server/db/schema';
import { requireWorkspaceAccess } from '#lib/server/permissions';
import { parseWorkItemKey } from '#lib/utils/export';

export const load: PageServerLoad = async ({ locals, params }) => {
	if (!locals.user) throw redirect(303, '/sign-in');

	const parsed = parseWorkItemKey(params.workItem);
	if (!parsed) throw error(404, 'Invalid work item key format (expected e.g. ENG-42)');

	const { workspace } = await requireWorkspaceAccess(locals.user.id, params.workspaceSlug);

	const [project] = await db
		.select({ id: projects.id, identifier: projects.identifier })
		.from(projects)
		.where(
			and(
				eq(projects.workspaceId, workspace.id),
				eq(projects.identifier, parsed.identifier),
				isNull(projects.deletedAt)
			)
		)
		.limit(1);

	if (!project) throw error(404, 'Project not found');

	const [issue] = await db
		.select({ id: issues.id })
		.from(issues)
		.where(
			and(
				eq(issues.projectId, project.id),
				eq(issues.sequenceId, parsed.sequenceId),
				isNull(issues.deletedAt)
			)
		)
		.limit(1);

	if (!issue) throw error(404, `Work item ${parsed.identifier}-${parsed.sequenceId} not found`);

	throw redirect(
		302,
		`/${workspace.slug}/projects/${project.id}/issues?search=${encodeURIComponent(
			`${project.identifier}-${parsed.sequenceId}`
		)}`
	);
};
