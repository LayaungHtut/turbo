import { and, asc, desc, eq, inArray, isNull } from 'drizzle-orm';
import { INTAKE_STATUS, STATE_GROUP, type IntakeStatus, type ModuleStatus } from '#lib/constants/plane';
import { db } from '#lib/server/db';
import {
	cycleIssues,
	cycles,
	intakeIssues,
	issues,
	issueViews,
	moduleIssues,
	modules,
	pages,
	states
} from '#lib/server/db/schema';
import { stripHtmlTags } from '#lib/utils/ordering';

export async function listProjectCycles(projectId: string) {
	const cycleRows = await db
		.select()
		.from(cycles)
		.where(
			and(eq(cycles.projectId, projectId), isNull(cycles.deletedAt), isNull(cycles.archivedAt))
		)
		.orderBy(desc(cycles.createdAt));

	if (cycleRows.length === 0) return [];

	const cycleIds = cycleRows.map((c) => c.id);
	const links = await db
		.select({
			cycleId: cycleIssues.cycleId,
			issueId: cycleIssues.issueId,
			stateGroup: states.group
		})
		.from(cycleIssues)
		.innerJoin(issues, and(eq(cycleIssues.issueId, issues.id), isNull(issues.deletedAt)))
		.leftJoin(states, eq(issues.stateId, states.id))
		.where(and(inArray(cycleIssues.cycleId, cycleIds), isNull(cycleIssues.deletedAt)));

	const stats = new Map<string, { total: number; completed: number; started: number }>();
	for (const link of links) {
		const s = stats.get(link.cycleId) ?? { total: 0, completed: 0, started: 0 };
		s.total += 1;
		if (link.stateGroup === STATE_GROUP.COMPLETED) s.completed += 1;
		else if (link.stateGroup === STATE_GROUP.STARTED) s.started += 1;
		stats.set(link.cycleId, s);
	}

	return cycleRows.map((c) => {
		const s = stats.get(c.id) ?? { total: 0, completed: 0, started: 0 };
		return {
			...c,
			totalIssues: s.total,
			completedIssues: s.completed,
			startedIssues: s.started
		};
	});
}

export async function createCycle(params: {
	workspaceId: string;
	projectId: string;
	ownedById: string;
	name: string;
	description?: string;
	startDate?: string | null;
	endDate?: string | null;
}) {
	const [created] = await db
		.insert(cycles)
		.values({
			workspaceId: params.workspaceId,
			projectId: params.projectId,
			ownedById: params.ownedById,
			name: params.name.trim(),
			description: params.description?.trim() ?? '',
			startDate: params.startDate ? new Date(params.startDate) : null,
			endDate: params.endDate ? new Date(params.endDate) : null
		})
		.returning();
	return created;
}

export async function listProjectModules(projectId: string) {
	const moduleRows = await db
		.select()
		.from(modules)
		.where(
			and(eq(modules.projectId, projectId), isNull(modules.deletedAt), isNull(modules.archivedAt))
		)
		.orderBy(desc(modules.createdAt));

	if (moduleRows.length === 0) return [];

	const moduleIds = moduleRows.map((m) => m.id);
	const links = await db
		.select({
			moduleId: moduleIssues.moduleId,
			stateGroup: states.group
		})
		.from(moduleIssues)
		.innerJoin(issues, and(eq(moduleIssues.issueId, issues.id), isNull(issues.deletedAt)))
		.leftJoin(states, eq(issues.stateId, states.id))
		.where(and(inArray(moduleIssues.moduleId, moduleIds), isNull(moduleIssues.deletedAt)));

	const stats = new Map<string, { total: number; completed: number }>();
	for (const link of links) {
		const s = stats.get(link.moduleId) ?? { total: 0, completed: 0 };
		s.total += 1;
		if (link.stateGroup === STATE_GROUP.COMPLETED) s.completed += 1;
		stats.set(link.moduleId, s);
	}

	return moduleRows.map((m) => {
		const s = stats.get(m.id) ?? { total: 0, completed: 0 };
		return { ...m, totalIssues: s.total, completedIssues: s.completed };
	});
}

export async function createModule(params: {
	workspaceId: string;
	projectId: string;
	leadId: string;
	name: string;
	description?: string;
	status?: ModuleStatus;
	startDate?: string | null;
	targetDate?: string | null;
}) {
	const [created] = await db
		.insert(modules)
		.values({
			workspaceId: params.workspaceId,
			projectId: params.projectId,
			leadId: params.leadId,
			name: params.name.trim(),
			description: params.description?.trim() ?? '',
			status: params.status ?? 'planned',
			startDate: params.startDate ?? null,
			targetDate: params.targetDate ?? null
		})
		.returning();
	return created;
}

export async function listProjectIntake(projectId: string) {
	return db
		.select({
			intake: intakeIssues,
			issue: issues
		})
		.from(intakeIssues)
		.innerJoin(issues, and(eq(intakeIssues.issueId, issues.id), isNull(issues.deletedAt)))
		.where(and(eq(intakeIssues.projectId, projectId), isNull(intakeIssues.deletedAt)))
		.orderBy(desc(intakeIssues.createdAt));
}

export async function updateIntakeStatus(params: {
	projectId: string;
	intakeId: string;
	status: IntakeStatus;
	snoozedTill?: string | null;
}) {
	const [row] = await db
		.update(intakeIssues)
		.set({
			status: params.status,
			snoozedTill: params.snoozedTill ? new Date(params.snoozedTill) : null,
			updatedAt: new Date()
		})
		.where(and(eq(intakeIssues.id, params.intakeId), eq(intakeIssues.projectId, params.projectId)))
		.returning();

	if (row && params.status === INTAKE_STATUS.ACCEPTED) {
		// Move issue out of Triage state into default Backlog/Todo state
		const [defaultState] = await db
			.select()
			.from(states)
			.where(
				and(
					eq(states.projectId, params.projectId),
					eq(states.isDefault, true),
					isNull(states.deletedAt)
				)
			)
			.limit(1);

		if (defaultState) {
			await db
				.update(issues)
				.set({ stateId: defaultState.id, updatedAt: new Date() })
				.where(eq(issues.id, row.issueId));
		}
	}

	return row;
}

export async function listProjectPages(projectId: string, userId: string) {
	const rows = await db
		.select()
		.from(pages)
		.where(
			and(eq(pages.projectId, projectId), isNull(pages.deletedAt), isNull(pages.archivedAt))
		)
		.orderBy(asc(pages.sortOrder), desc(pages.updatedAt));

	return rows.filter((p) => p.access === 0 || p.ownedById === userId);
}

export async function createPage(params: {
	workspaceId: string;
	projectId: string;
	ownedById: string;
	name?: string;
	descriptionHtml?: string;
	access?: number;
}) {
	const html = params.descriptionHtml ?? '<p></p>';
	const [created] = await db
		.insert(pages)
		.values({
			workspaceId: params.workspaceId,
			projectId: params.projectId,
			ownedById: params.ownedById,
			name: params.name?.trim() || 'Untitled Page',
			descriptionHtml: html,
			descriptionStripped: stripHtmlTags(html) || null,
			access: params.access ?? 0
		})
		.returning();
	return created;
}

export async function listProjectViews(projectId: string, userId: string) {
	const rows = await db
		.select()
		.from(issueViews)
		.where(and(eq(issueViews.projectId, projectId), isNull(issueViews.deletedAt)))
		.orderBy(asc(issueViews.sortOrder), desc(issueViews.createdAt));

	return rows.filter((v) => v.access === 1 || v.ownedById === userId);
}
