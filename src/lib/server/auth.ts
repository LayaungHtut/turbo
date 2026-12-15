import { createHash, randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';
import type { Cookies } from '@sveltejs/kit';
import { eq } from 'drizzle-orm';
import { db } from '#lib/server/db';
import { sessions, users } from '#lib/server/db/schema';

export const SESSION_COOKIE_NAME = 'plane_session';
const SESSION_TTL_MS = 1000 * 60 * 60 * 24 * 30; // 30 days
const SESSION_REFRESH_WINDOW_MS = 1000 * 60 * 60 * 24 * 15; // 15 days

export function hashPassword(password: string): string {
	const salt = randomBytes(16).toString('hex');
	const derived = scryptSync(password, salt, 64).toString('hex');
	return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
	const [salt, keyHex] = storedHash.split(':');
	if (!salt || !keyHex) return false;
	const derived = scryptSync(password, salt, 64);
	const keyBuf = Buffer.from(keyHex, 'hex');
	if (derived.length !== keyBuf.length) return false;
	return timingSafeEqual(derived, keyBuf);
}

export function generateSessionToken(): string {
	return randomBytes(32).toString('base64url');
}

export function hashSessionToken(token: string): string {
	return createHash('sha256').update(token).digest('hex');
}

export async function createSession(userId: string) {
	const token = generateSessionToken();
	const sessionId = hashSessionToken(token);
	const expiresAt = new Date(Date.now() + SESSION_TTL_MS);

	await db.insert(sessions).values({
		id: sessionId,
		userId,
		expiresAt
	});

	return { token, sessionId, expiresAt };
}

export async function validateSessionToken(token: string) {
	const sessionId = hashSessionToken(token);
	const rows = await db
		.select({
			session: {
				id: sessions.id,
				expiresAt: sessions.expiresAt
			},
			user: {
				id: users.id,
				email: users.email,
				username: users.username,
				displayName: users.displayName,
				avatarUrl: users.avatarUrl,
				isSuperuser: users.isSuperuser,
				isActive: users.isActive
			}
		})
		.from(sessions)
		.innerJoin(users, eq(sessions.userId, users.id))
		.where(eq(sessions.id, sessionId))
		.limit(1);

	const row = rows[0];
	if (!row || !row.user.isActive) {
		return { session: null, user: null };
	}

	const now = Date.now();
	if (now >= row.session.expiresAt.getTime()) {
		await db.delete(sessions).where(eq(sessions.id, sessionId));
		return { session: null, user: null };
	}

	// Sliding window refresh
	if (now >= row.session.expiresAt.getTime() - SESSION_REFRESH_WINDOW_MS) {
		const newExpiresAt = new Date(now + SESSION_TTL_MS);
		await db
			.update(sessions)
			.set({ expiresAt: newExpiresAt })
			.where(eq(sessions.id, sessionId));
		row.session.expiresAt = newExpiresAt;
	}

	return {
		session: row.session,
		user: {
			id: row.user.id,
			email: row.user.email,
			username: row.user.username,
			displayName: row.user.displayName,
			avatarUrl: row.user.avatarUrl,
			isSuperuser: row.user.isSuperuser
		}
	};
}

export async function invalidateSession(sessionId: string): Promise<void> {
	await db.delete(sessions).where(eq(sessions.id, sessionId));
}

export function setSessionCookie(cookies: Cookies, token: string, expiresAt: Date): void {
	cookies.set(SESSION_COOKIE_NAME, token, {
		path: '/',
		httpOnly: true,
		sameSite: 'lax',
		secure: process.env.NODE_ENV === 'production',
		expires: expiresAt
	});
}

export function deleteSessionCookie(cookies: Cookies): void {
	cookies.delete(SESSION_COOKIE_NAME, { path: '/' });
}
