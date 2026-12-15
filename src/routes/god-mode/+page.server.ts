import { error, redirect } from '@sveltejs/kit';
import { count, desc, isNull } from 'drizzle-orm';
import type { PageServerLoad } from './$types';
import { db } from '#lib/server/db';
import { issues, projects, sessions, users, workspaces } from '#lib/server/db/schema';

export const load: PageServerLoad = async ({ locals }) => {
	if (!locals.user) throw redirect(303, '/sign-in');
	if (!locals.user.isSuperuser) {
		throw error(403, 'God Mode requires instance superuser privileges');
	}

	const [
		[userCount],
		[workspaceCount],
		[projectCount],
		[issueCount],
		[sessionCount],
		recentUsers,
		allWorkspaces
	] = await Promise.all([
		db.select({ value: count() }).from(users),
		db.select({ value: count() }).from(workspaces).where(isNull(workspaces.deletedAt)),
		db.select({ value: count() }).from(projects).where(isNull(projects.deletedAt)),
		db.select({ value: count() }).from(issues).where(isNull(issues.deletedAt)),
		db.select({ value: count() }).from(sessions),
		db
			.select({
				id: users.id,
				email: users.email,
				displayName: users.displayName,
				isActive: users.isActive,
				isSuperuser: users.isSuperuser,
				createdAt: users.createdAt
			})
			.from(users)
			.orderBy(desc(users.createdAt))
			.limit(50),
		db
			.select({
				id: workspaces.id,
				name: workspaces.name,
				slug: workspaces.slug,
				createdAt: workspaces.createdAt
			})
			.from(workspaces)
			.where(isNull(workspaces.deletedAt))
			.orderBy(desc(workspaces.createdAt))
			.limit(50)
	]);

	return {
		stats: {
			users: userCount?.value ?? 0,
			workspaces: workspaceCount?.value ?? 0,
			projects: projectCount?.value ?? 0,
			issues: issueCount?.value ?? 0,
			activeSessions: sessionCount?.value ?? 0
		},
		users: recentUsers,
		workspaces: allWorkspaces,
		currentUserId: locals.user.id
	};
};
