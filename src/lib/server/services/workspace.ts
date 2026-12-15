import { and, asc, eq, isNull } from 'drizzle-orm';
import {
	DEFAULT_STATES,
	PROJECT_NETWORK,
	RESTRICTED_WORKSPACE_SLUGS,
	ROLE
} from '#lib/constants/plane';
import { db } from '#lib/server/db';
import {
	projectMembers,
	projects,
	states,
	workspaceMembers,
	workspaces
} from '#lib/server/db/schema';
import { slugify } from '#lib/utils/ordering';

export async function listUserWorkspaces(userId: string) {
	return db
		.select({
			id: workspaces.id,
			name: workspaces.name,
			slug: workspaces.slug,
			logoUrl: workspaces.logoUrl,
			timezone: workspaces.timezone,
			backgroundColor: workspaces.backgroundColor,
			role: workspaceMembers.role
		})
		.from(workspaces)
		.innerJoin(
			workspaceMembers,
			and(
				eq(workspaceMembers.workspaceId, workspaces.id),
				eq(workspaceMembers.memberId, userId),
				eq(workspaceMembers.isActive, true),
				isNull(workspaceMembers.deletedAt)
			)
		)
		.where(isNull(workspaces.deletedAt))
		.orderBy(asc(workspaces.name));
}

export async function createWorkspace(params: {
	name: string;
	slug?: string;
	ownerId: string;
	timezone?: string;
}) {
	const rawSlug = slugify(params.slug || params.name);
	if (!rawSlug || RESTRICTED_WORKSPACE_SLUGS.has(rawSlug)) {
		throw new Error('Workspace slug is invalid or reserved');
	}

	const [workspace] = await db
		.insert(workspaces)
		.values({
			name: params.name.trim(),
			slug: rawSlug,
			ownerId: params.ownerId,
			timezone: params.timezone || 'UTC'
		})
		.returning();

	await db.insert(workspaceMembers).values({
		workspaceId: workspace.id,
		memberId: params.ownerId,
		role: ROLE.ADMIN,
		isActive: true
	});

	return workspace;
}

export async function listWorkspaceProjects(workspaceId: string, userId: string) {
	return db
		.select({
			id: projects.id,
			name: projects.name,
			identifier: projects.identifier,
			description: projects.description,
			emoji: projects.emoji,
			network: projects.network,
			cycleView: projects.cycleView,
			moduleView: projects.moduleView,
			issueViewsView: projects.issueViewsView,
			pageView: projects.pageView,
			intakeView: projects.intakeView,
			role: projectMembers.role
		})
		.from(projects)
		.innerJoin(
			projectMembers,
			and(
				eq(projectMembers.projectId, projects.id),
				eq(projectMembers.memberId, userId),
				eq(projectMembers.isActive, true),
				isNull(projectMembers.deletedAt)
			)
		)
		.where(
			and(
				eq(projects.workspaceId, workspaceId),
				isNull(projects.deletedAt),
				isNull(projects.archivedAt)
			)
		)
		.orderBy(asc(projects.name));
}

export async function createProject(params: {
	workspaceId: string;
	userId: string;
	name: string;
	identifier: string;
	description?: string;
	emoji?: string;
	network?: number;
}) {
	const cleanIdentifier = params.identifier
		.trim()
		.toUpperCase()
		.replace(/[^A-Z0-9]/g, '')
		.slice(0, 12);

	if (!cleanIdentifier) {
		throw new Error('Project identifier must contain letters or numbers');
	}

	const [project] = await db
		.insert(projects)
		.values({
			workspaceId: params.workspaceId,
			name: params.name.trim(),
			identifier: cleanIdentifier,
			description: params.description?.trim() ?? '',
			emoji: params.emoji ?? '🚀',
			network: params.network ?? PROJECT_NETWORK.PUBLIC,
			projectLeadId: params.userId,
			createdById: params.userId
		})
		.returning();

	await db.insert(projectMembers).values({
		workspaceId: params.workspaceId,
		projectId: project.id,
		memberId: params.userId,
		role: ROLE.ADMIN,
		isActive: true
	});

	// Seed Plane's 6 default workflow states (Backlog, Todo, In Progress, Done, Cancelled, Triage)
	await db.insert(states).values(
		DEFAULT_STATES.map((st) => ({
			workspaceId: params.workspaceId,
			projectId: project.id,
			name: st.name,
			slug: slugify(st.name),
			color: st.color,
			sequence: st.sequence,
			group: st.group,
			isDefault: st.isDefault,
			isTriage: st.isTriage
		}))
	);

	return project;
}
