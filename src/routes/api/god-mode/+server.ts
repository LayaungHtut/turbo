import { json, error } from '@sveltejs/kit';
import { eq } from 'drizzle-orm';
import type { RequestHandler } from './$types';
import { db } from '#lib/server/db';
import { users } from '#lib/server/db/schema';

export const PATCH: RequestHandler = async ({ locals, request }) => {
	if (!locals.user) throw error(401, 'Unauthorized');
	if (!locals.user.isSuperuser) throw error(403, 'Superuser privileges required');

	const body = (await request.json()) as {
		userId?: string;
		isActive?: boolean;
		isSuperuser?: boolean;
	};
	if (!body.userId) throw error(400, 'userId is required');
	if (body.userId === locals.user.id && body.isActive === false) {
		throw error(400, 'Cannot deactivate your own admin account');
	}

	const patch: Partial<typeof users.$inferInsert> = { updatedAt: new Date() };
	if (body.isActive !== undefined) patch.isActive = body.isActive;
	if (body.isSuperuser !== undefined) patch.isSuperuser = body.isSuperuser;

	const [updated] = await db
		.update(users)
		.set(patch)
		.where(eq(users.id, body.userId))
		.returning({
			id: users.id,
			email: users.email,
			displayName: users.displayName,
			isActive: users.isActive,
			isSuperuser: users.isSuperuser
		});

	if (!updated) throw error(404, 'User not found');
	return json({ user: updated });
};
