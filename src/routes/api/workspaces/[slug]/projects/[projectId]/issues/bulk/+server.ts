import { json, error } from '@sveltejs/kit';
import { and, eq, inArray, isNull } from 'drizzle-orm';
import type { RequestHandler } from './$types';
import { PRIORITY_ORDER, ROLE, type Priority } from '#lib/constants/plane';
import { db } from '#lib/server/db';
import { issues, states } from '#lib/server/db/schema';
import { requireProjectAccess } from '#lib/server/permissions';
import { publishProjectEvent } from '#lib/server/realtime';
import { resolveCompletedAt } from '#lib/server/services/issue';

export type BulkActionType = 'updateState' | 'updatePriority' | 'archive' | 'delete';

export interface BulkActionBody {
	action: BulkActionType;
	issueIds: string[];
	stateId?: string | null;
	priority?: Priority;
}

export const POST: RequestHandler = async ({ locals, params, request }) => {
	if (!locals.user) throw error(401, 'Unauthorized');
	const { project } = await requireProjectAccess(
		locals.user.id,
		params.slug,
		params.projectId,
		[ROLE.ADMIN, ROLE.MEMBER]
	);

	const body = (await request.json()) as BulkActionBody;
	if (!Array.isArray(body.issueIds) || body.issueIds.length === 0) {
		throw error(400, 'issueIds must be a non-empty array');
	}
	if (body.issueIds.length > 200) {
		throw error(400, 'Maximum 200 work items per bulk action');
	}

	const scope = and(
		eq(issues.projectId, project.id),
		inArray(issues.id, body.issueIds),
		isNull(issues.deletedAt)
	);

	if (body.action === 'updateState') {
		let nextGroup = null;
		if (body.stateId) {
			const [st] = await db
				.select()
				.from(states)
				.where(and(eq(states.id, body.stateId), eq(states.projectId, project.id)))
				.limit(1);
			nextGroup = st?.group ?? null;
		}
		await db
			.update(issues)
			.set({
				stateId: body.stateId ?? null,
				completedAt: resolveCompletedAt(nextGroup, null),
				updatedById: locals.user.id,
				updatedAt: new Date()
			})
			.where(scope);

		for (const issueId of body.issueIds) {
			publishProjectEvent({
				type: 'issue.updated',
				projectId: project.id,
				issueId,
				actorId: locals.user.id,
				payload: { stateId: body.stateId ?? null }
			});
		}
		return json({ updated: body.issueIds.length });
	}

	if (body.action === 'updatePriority') {
		if (!body.priority || !PRIORITY_ORDER.includes(body.priority)) {
			throw error(400, 'Valid priority is required');
		}
		await db
			.update(issues)
			.set({ priority: body.priority, updatedById: locals.user.id, updatedAt: new Date() })
			.where(scope);

		for (const issueId of body.issueIds) {
			publishProjectEvent({
				type: 'issue.updated',
				projectId: project.id,
				issueId,
				actorId: locals.user.id,
				payload: { priority: body.priority }
			});
		}
		return json({ updated: body.issueIds.length });
	}

	if (body.action === 'archive') {
		const todayIso = new Date().toISOString().slice(0, 10);
		await db
			.update(issues)
			.set({ archivedAt: todayIso, updatedById: locals.user.id, updatedAt: new Date() })
			.where(scope);

		for (const issueId of body.issueIds) {
			publishProjectEvent({
				type: 'issue.archived',
				projectId: project.id,
				issueId,
				actorId: locals.user.id
			});
		}
		return json({ archived: body.issueIds.length });
	}

	if (body.action === 'delete') {
		await db
			.update(issues)
			.set({ deletedAt: new Date(), updatedById: locals.user.id })
			.where(scope);

		for (const issueId of body.issueIds) {
			publishProjectEvent({
				type: 'issue.deleted',
				projectId: project.id,
				issueId,
				actorId: locals.user.id
			});
		}
		return json({ deleted: body.issueIds.length });
	}

	throw error(400, 'Unsupported bulk action');
};
