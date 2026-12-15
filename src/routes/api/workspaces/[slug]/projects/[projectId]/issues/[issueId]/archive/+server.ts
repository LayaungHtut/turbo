import { json, error } from '@sveltejs/kit';
import { and, eq, isNull } from 'drizzle-orm';
import type { RequestHandler } from './$types';
import { ROLE } from '#lib/constants/plane';
import { db } from '#lib/server/db';
import { issues } from '#lib/server/db/schema';
import { requireProjectAccess } from '#lib/server/permissions';

export const POST: RequestHandler = async ({ locals, params }) => {
	if (!locals.user) throw error(401, 'Unauthorized');
	const { project } = await requireProjectAccess(
		locals.user.id,
		params.slug,
		params.projectId,
		[ROLE.ADMIN, ROLE.MEMBER]
	);

	const todayIso = new Date().toISOString().slice(0, 10);
	const [archived] = await db
		.update(issues)
		.set({ archivedAt: todayIso, updatedById: locals.user.id, updatedAt: new Date() })
		.where(
			and(
				eq(issues.id, params.issueId),
				eq(issues.projectId, project.id),
				isNull(issues.deletedAt)
			)
		)
		.returning({ id: issues.id, archivedAt: issues.archivedAt });

	if (!archived) throw error(404, 'Work item not found');
	return json({ archived });
};

export const DELETE: RequestHandler = async ({ locals, params }) => {
	if (!locals.user) throw error(401, 'Unauthorized');
	const { project } = await requireProjectAccess(
		locals.user.id,
		params.slug,
		params.projectId,
		[ROLE.ADMIN, ROLE.MEMBER]
	);

	const [restored] = await db
		.update(issues)
		.set({ archivedAt: null, updatedById: locals.user.id, updatedAt: new Date() })
		.where(
			and(
				eq(issues.id, params.issueId),
				eq(issues.projectId, project.id),
				isNull(issues.deletedAt)
			)
		)
		.returning({ id: issues.id });

	if (!restored) throw error(404, 'Work item not found');
	return json({ restored: true, id: restored.id });
};
