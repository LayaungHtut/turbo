import { json, error } from '@sveltejs/kit';
import { and, desc, eq, isNull } from 'drizzle-orm';
import type { RequestHandler } from './$types';
import { ROLE } from '#lib/constants/plane';
import { db } from '#lib/server/db';
import { estimates } from '#lib/server/db/schema';
import { requireProjectAccess } from '#lib/server/permissions';

export const GET: RequestHandler = async ({ locals, params }) => {
	if (!locals.user) throw error(401, 'Unauthorized');
	const { project } = await requireProjectAccess(locals.user.id, params.slug, params.projectId);

	const list = await db
		.select()
		.from(estimates)
		.where(and(eq(estimates.projectId, project.id), isNull(estimates.deletedAt)))
		.orderBy(desc(estimates.createdAt));

	return json({ estimates: list });
};

export const POST: RequestHandler = async ({ locals, params, request }) => {
	if (!locals.user) throw error(401, 'Unauthorized');
	const { workspace, project } = await requireProjectAccess(
		locals.user.id,
		params.slug,
		params.projectId,
		[ROLE.ADMIN]
	);

	const body = (await request.json()) as {
		name?: string;
		type?: 'points' | 'categories' | 'time';
		points?: Array<{ key: number; value: string }>;
	};
	if (!body.name?.trim()) throw error(400, 'Estimate scale name is required');

	const defaultPoints =
		body.type === 'categories'
			? [
					{ key: 1, value: 'XS' },
					{ key: 2, value: 'S' },
					{ key: 3, value: 'M' },
					{ key: 4, value: 'L' },
					{ key: 5, value: 'XL' }
				]
			: body.type === 'time'
				? [
						{ key: 1, value: '1h' },
						{ key: 2, value: '2h' },
						{ key: 4, value: '4h' },
						{ key: 8, value: '1d' },
						{ key: 16, value: '2d' }
					]
				: [
						{ key: 1, value: '1' },
						{ key: 2, value: '2' },
						{ key: 3, value: '3' },
						{ key: 5, value: '5' },
						{ key: 8, value: '8' },
						{ key: 13, value: '13' }
					];

	const [created] = await db
		.insert(estimates)
		.values({
			workspaceId: workspace.id,
			projectId: project.id,
			name: body.name.trim(),
			type: body.type ?? 'points',
			points: body.points?.length ? body.points : defaultPoints
		})
		.returning();

	return json({ estimate: created }, { status: 201 });
};

export const DELETE: RequestHandler = async ({ locals, params, request }) => {
	if (!locals.user) throw error(401, 'Unauthorized');
	const { project } = await requireProjectAccess(
		locals.user.id,
		params.slug,
		params.projectId,
		[ROLE.ADMIN]
	);
	const body = (await request.json()) as { id?: string };
	if (!body.id) throw error(400, 'Estimate id is required');

	await db
		.update(estimates)
		.set({ deletedAt: new Date() })
		.where(and(eq(estimates.id, body.id), eq(estimates.projectId, project.id)));

	return json({ deleted: true });
};
