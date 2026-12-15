import { json, error } from '@sveltejs/kit';
import { and, eq } from 'drizzle-orm';
import type { RequestHandler } from './$types';
import { ROLE } from '#lib/constants/plane';
import { db } from '#lib/server/db';
import { issueReactions } from '#lib/server/db/schema';
import { requireProjectAccess } from '#lib/server/permissions';

export const GET: RequestHandler = async ({ locals, params }) => {
	if (!locals.user) throw error(401, 'Unauthorized');
	await requireProjectAccess(locals.user.id, params.slug, params.projectId);

	const rows = await db
		.select({
			reaction: issueReactions.reaction,
			actorId: issueReactions.actorId
		})
		.from(issueReactions)
		.where(eq(issueReactions.issueId, params.issueId));

	const grouped = new Map<string, { reaction: string; count: number; reactedByMe: boolean }>();
	for (const r of rows) {
		const entry = grouped.get(r.reaction) ?? {
			reaction: r.reaction,
			count: 0,
			reactedByMe: false
		};
		entry.count += 1;
		if (r.actorId === locals.user.id) entry.reactedByMe = true;
		grouped.set(r.reaction, entry);
	}

	return json({ reactions: Array.from(grouped.values()) });
};

export const POST: RequestHandler = async ({ locals, params, request }) => {
	if (!locals.user) throw error(401, 'Unauthorized');
	const { workspace, project } = await requireProjectAccess(
		locals.user.id,
		params.slug,
		params.projectId,
		[ROLE.ADMIN, ROLE.MEMBER, ROLE.GUEST]
	);

	const body = (await request.json()) as { reaction?: string };
	const reaction = body.reaction?.trim().slice(0, 16);
	if (!reaction) throw error(400, 'reaction is required');

	const [existing] = await db
		.select()
		.from(issueReactions)
		.where(
			and(
				eq(issueReactions.issueId, params.issueId),
				eq(issueReactions.actorId, locals.user.id),
				eq(issueReactions.reaction, reaction)
			)
		)
		.limit(1);

	if (existing) {
		await db.delete(issueReactions).where(eq(issueReactions.id, existing.id));
		return json({ toggled: false, reaction });
	}

	await db.insert(issueReactions).values({
		workspaceId: workspace.id,
		projectId: project.id,
		issueId: params.issueId,
		actorId: locals.user.id,
		reaction
	});

	return json({ toggled: true, reaction }, { status: 201 });
};
