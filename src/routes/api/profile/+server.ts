import { json, error } from '@sveltejs/kit';
import { eq } from 'drizzle-orm';
import type { RequestHandler } from './$types';
import { db } from '#lib/server/db';
import { users } from '#lib/server/db/schema';

export const PATCH: RequestHandler = async ({ locals, request }) => {
	if (!locals.user) throw error(401, 'Unauthorized');
	const body = (await request.json()) as { displayName?: string };
	const displayName = body.displayName?.trim();
	if (!displayName || displayName.length < 2) {
		throw error(400, 'Display name must be at least 2 characters');
	}

	const [updated] = await db
		.update(users)
		.set({ displayName, updatedAt: new Date() })
		.where(eq(users.id, locals.user.id))
		.returning({ id: users.id, displayName: users.displayName, email: users.email });

	return json({ user: updated });
};
