import { json, error } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { INTAKE_STATUS, ROLE, type IntakeStatus } from '#lib/constants/plane';
import { db } from '#lib/server/db';
import { intakeIssues } from '#lib/server/db/schema';
import { requireProjectAccess } from '#lib/server/permissions';
import { createIssue } from '#lib/server/services/issue';
import { listProjectIntake, updateIntakeStatus } from '#lib/server/services/planning';

export const GET: RequestHandler = async ({ locals, params }) => {
	if (!locals.user) throw error(401, 'Unauthorized');
	const { project } = await requireProjectAccess(locals.user.id, params.slug, params.projectId);
	const items = await listProjectIntake(project.id);
	return json({ intake: items });
};

export const POST: RequestHandler = async ({ locals, params, request }) => {
	if (!locals.user) throw error(401, 'Unauthorized');
	const { workspace, project } = await requireProjectAccess(
		locals.user.id,
		params.slug,
		params.projectId,
		[ROLE.ADMIN, ROLE.MEMBER, ROLE.GUEST]
	);
	const body = (await request.json()) as { name?: string; descriptionHtml?: string };
	if (!body.name?.trim()) throw error(400, 'Title is required');

	const issue = await createIssue({
		workspaceId: workspace.id,
		projectId: project.id,
		actorId: locals.user.id,
		name: body.name,
		descriptionHtml: body.descriptionHtml,
		isTriage: true
	});

	const [intake] = await db
		.insert(intakeIssues)
		.values({
			workspaceId: workspace.id,
			projectId: project.id,
			issueId: issue.id,
			status: INTAKE_STATUS.PENDING
		})
		.returning();

	return json({ intake, issue }, { status: 201 });
};

export const PATCH: RequestHandler = async ({ locals, params, request }) => {
	if (!locals.user) throw error(401, 'Unauthorized');
	const { project } = await requireProjectAccess(
		locals.user.id,
		params.slug,
		params.projectId,
		[ROLE.ADMIN, ROLE.MEMBER]
	);
	const body = (await request.json()) as {
		intakeId?: string;
		status?: IntakeStatus;
		snoozedTill?: string | null;
	};
	if (!body.intakeId || body.status === undefined) {
		throw error(400, 'intakeId and status are required');
	}

	const updated = await updateIntakeStatus({
		projectId: project.id,
		intakeId: body.intakeId,
		status: body.status,
		snoozedTill: body.snoozedTill
	});
	if (!updated) throw error(404, 'Intake item not found');
	return json({ intake: updated });
};
