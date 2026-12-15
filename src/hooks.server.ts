import type { Handle } from '@sveltejs/kit/hooks';
import {
	deleteSessionCookie,
	SESSION_COOKIE_NAME,
	setSessionCookie,
	validateSessionToken
} from '#lib/server/auth';

export const handle: Handle = async ({ event, resolve }) => {
	const token = event.cookies.get(SESSION_COOKIE_NAME);
	if (!token) {
		event.locals.user = null;
		event.locals.session = null;
		return resolve(event);
	}

	try {
		const { session, user } = await validateSessionToken(token);
		if (session && user) {
			setSessionCookie(event.cookies, token, session.expiresAt);
		} else {
			deleteSessionCookie(event.cookies);
		}
		event.locals.user = user;
		event.locals.session = session;
	} catch {
		event.locals.user = null;
		event.locals.session = null;
	}

	return resolve(event);
};
