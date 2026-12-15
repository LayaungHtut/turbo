import { fail, redirect } from '@sveltejs/kit';
import { count, eq } from 'drizzle-orm';
import type { Actions, PageServerLoad } from './$types';
import { createSession, hashPassword, setSessionCookie } from '#lib/server/auth';
import { db } from '#lib/server/db';
import { users } from '#lib/server/db/schema';
import { slugify } from '#lib/utils/ordering';

export const load: PageServerLoad = async ({ locals }) => {
	if (locals.user) throw redirect(303, '/');
	return {};
};

export const actions: Actions = {
	default: async ({ request, cookies }) => {
		const formData = await request.formData();
		const displayName = String(formData.get('displayName') ?? '').trim();
		const email = String(formData.get('email') ?? '')
			.trim()
			.toLowerCase();
		const password = String(formData.get('password') ?? '');

		if (!displayName || !email || password.length < 8) {
			return fail(400, {
				displayName,
				email,
				error: 'Name, email, and a password of at least 8 characters are required.'
			});
		}

		const [existing] = await db.select().from(users).where(eq(users.email, email)).limit(1);
		if (existing) {
			return fail(409, {
				displayName,
				email,
				error: 'An account with this email already exists.'
			});
		}

		const baseUsername = slugify(email.split('@')[0] || displayName) || 'user';
		const username = `${baseUsername}-${Math.random().toString(36).slice(2, 6)}`;

		const [{ value: existingUsersCount }] = await db.select({ value: count() }).from(users);

		const [created] = await db
			.insert(users)
			.values({
				email,
				username,
				displayName,
				passwordHash: hashPassword(password),
				isSuperuser: existingUsersCount === 0
			})
			.returning();

		const { token, expiresAt } = await createSession(created.id);
		setSessionCookie(cookies, token, expiresAt);

		throw redirect(303, '/create-workspace');
	}
};
