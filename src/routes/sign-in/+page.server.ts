import { fail, redirect } from '@sveltejs/kit';
import { eq } from 'drizzle-orm';
import type { Actions, PageServerLoad } from './$types';
import { createSession, setSessionCookie, verifyPassword } from '#lib/server/auth';
import { db } from '#lib/server/db';
import { users } from '#lib/server/db/schema';
import { listUserWorkspaces } from '#lib/server/services/workspace';

export const load: PageServerLoad = async ({ locals }) => {
	if (locals.user) {
		const ws = await listUserWorkspaces(locals.user.id);
		if (ws[0]) throw redirect(303, `/${ws[0].slug}`);
		throw redirect(303, '/create-workspace');
	}
	return {};
};

export const actions: Actions = {
	default: async ({ request, cookies }) => {
		const formData = await request.formData();
		const email = String(formData.get('email') ?? '')
			.trim()
			.toLowerCase();
		const password = String(formData.get('password') ?? '');

		if (!email || !password) {
			return fail(400, { email, error: 'Email and password are required.' });
		}

		const [user] = await db.select().from(users).where(eq(users.email, email)).limit(1);
		if (!user || !user.isActive || !verifyPassword(password, user.passwordHash)) {
			return fail(401, { email, error: 'Invalid email or password.' });
		}

		const { token, expiresAt } = await createSession(user.id);
		setSessionCookie(cookies, token, expiresAt);

		const ws = await listUserWorkspaces(user.id);
		if (ws[0]) throw redirect(303, `/${ws[0].slug}`);
		throw redirect(303, '/create-workspace');
	}
};
