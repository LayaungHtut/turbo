import { error } from '@sveltejs/kit';
import { and, eq, isNull } from 'drizzle-orm';
import { ROLE, type RoleValue } from '#lib/constants/plane';
import { db } from '#lib/server/db';
import { projectMembers, projects, workspaceMembers, workspaces } from '#lib/server/db/schema';

/**
 * Pure RBAC check mirroring Plane's 3-tier numeric model:
 * - ADMIN = 20, MEMBER = 15, GUEST = 5
 * - A workspace ADMIN who is an active member of a project inherits project ADMIN privileges.
 */
export function hasEffectiveRole(params: {
	allowedRoles: RoleValue[];
	workspaceRole: number | null;
	projectRole?: number | null;
	level: 'WORKSPACE' | 'PROJECT';
}): boolean {
	const { allowedRoles, workspaceRole, projectRole, level } = params;
	if (workspaceRole === null) return false;

	if (level === 'WORKSPACE') {
		return allowedRoles.includes(workspaceRole as RoleValue);
	}

	if (projectRole === null || projectRole === undefined) return false;
	if (allowedRoles.includes(projectRole as RoleValue)) return true;

	// Plane's workspace-admin override for projects they belong to
	if (workspaceRole === ROLE.ADMIN && allowedRoles.includes(ROLE.ADMIN)) {
		return true;
	}

	return false;
}

/**
 * Mirrors Plane's `issue_hidden_from_guest`:
 * Restricted project GUESTs (`guestViewAllFeatures === false`) may only view issues they created.
 */
export function isIssueHiddenFromGuest(params: {
	projectRole: number;
	workspaceRole: number;
	guestViewAllFeatures: boolean;
	issueCreatedById: string | null;
	userId: string;
}): boolean {
	if (params.workspaceRole === ROLE.ADMIN) return false;
	if (params.projectRole > ROLE.GUEST) return false;
	if (params.guestViewAllFeatures) return false;
	return params.issueCreatedById !== params.userId;
}

export async function requireWorkspaceAccess(
	userId: string,
	workspaceSlug: string,
	allowedRoles: RoleValue[] = [ROLE.ADMIN, ROLE.MEMBER, ROLE.GUEST]
) {
	const rows = await db
		.select({
			workspace: workspaces,
			membership: workspaceMembers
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
		.where(and(eq(workspaces.slug, workspaceSlug), isNull(workspaces.deletedAt)))
		.limit(1);

	const row = rows[0];
	if (!row) {
		throw error(404, 'Workspace not found or access denied');
	}

	if (
		!hasEffectiveRole({
			allowedRoles,
			workspaceRole: row.membership.role,
			level: 'WORKSPACE'
		})
	) {
		throw error(403, 'Insufficient workspace permissions');
	}

	return row;
}

export async function requireProjectAccess(
	userId: string,
	workspaceSlug: string,
	projectId: string,
	allowedRoles: RoleValue[] = [ROLE.ADMIN, ROLE.MEMBER, ROLE.GUEST]
) {
	const { workspace, membership: workspaceMembership } = await requireWorkspaceAccess(
		userId,
		workspaceSlug
	);

	const rows = await db
		.select({
			project: projects,
			membership: projectMembers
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
				eq(projects.id, projectId),
				eq(projects.workspaceId, workspace.id),
				isNull(projects.deletedAt)
			)
		)
		.limit(1);

	const row = rows[0];
	if (!row) {
		throw error(404, 'Project not found or access denied');
	}

	if (
		!hasEffectiveRole({
			allowedRoles,
			workspaceRole: workspaceMembership.role,
			projectRole: row.membership.role,
			level: 'PROJECT'
		})
	) {
		throw error(403, 'Insufficient project permissions');
	}

	return {
		workspace,
		workspaceMembership,
		project: row.project,
		projectMembership: row.membership
	};
}
