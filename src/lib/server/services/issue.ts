import { and, asc, desc, eq, inArray, isNull, max, ne, sql } from 'drizzle-orm';
import {
	ROLE,
	STATE_GROUP,
	type IssueRelationType,
	type Priority,
	type StateGroup
} from '#lib/constants/plane';
import { db } from '#lib/server/db';
import {
	issueActivities,
	issueAssignees,
	issueComments,
	issueLabels,
	issueRelations,
	issues,
	issueSequences,
	labels,
	states,
	users
} from '#lib/server/db/schema';
import {
	DEFAULT_SORT_ORDER,
	SORT_ORDER_STEP,
	stripHtmlTags,
	uuidToAdvisoryLockKey
} from '#lib/utils/ordering';

export interface HydratedIssue {
	id: string;
	projectId: string;
	parentId: string | null;
	stateId: string | null;
	sequenceId: number;
	name: string;
	descriptionHtml: string;
	priority: Priority;
	startDate: string | null;
	targetDate: string | null;
	point: number | null;
	sortOrder: number;
	completedAt: string | null;
	createdById: string | null;
	createdAt: string;
	updatedAt: string;
	assigneeIds: string[];
	labelIds: string[];
	subIssueCount: number;
}

export function resolveCompletedAt(
	nextStateGroup: StateGroup | null | undefined,
	previousCompletedAt: Date | null
): Date | null {
	if (!nextStateGroup) return previousCompletedAt;
	if (nextStateGroup === STATE_GROUP.COMPLETED) {
		return previousCompletedAt ?? new Date();
	}
	return null;
}

export async function listProjectIssues(params: {
	projectId: string;
	userId: string;
	projectRole: number;
	workspaceRole: number;
	guestViewAllFeatures: boolean;
}) {
	const restrictedGuest =
		params.workspaceRole !== ROLE.ADMIN &&
		params.projectRole <= ROLE.GUEST &&
		!params.guestViewAllFeatures;

	const conditions = [
		eq(issues.projectId, params.projectId),
		isNull(issues.deletedAt),
		isNull(issues.archivedAt),
		eq(issues.isDraft, false)
	];

	if (restrictedGuest) {
		conditions.push(eq(issues.createdById, params.userId));
	}

	const rows = await db
		.select({
			issue: issues,
			stateGroup: states.group
		})
		.from(issues)
		.leftJoin(states, eq(issues.stateId, states.id))
		.where(and(...conditions))
		.orderBy(asc(issues.sortOrder), desc(issues.createdAt));

	// Exclude triage state items from main work items list (matches Plane's IssueManager)
	const visibleRows = rows.filter((r) => r.stateGroup !== STATE_GROUP.TRIAGE);
	const issueIds = visibleRows.map((r) => r.issue.id);

	if (issueIds.length === 0) return [] as HydratedIssue[];

	const [assigneeRows, labelRows] = await Promise.all([
		db
			.select({ issueId: issueAssignees.issueId, assigneeId: issueAssignees.assigneeId })
			.from(issueAssignees)
			.where(and(inArray(issueAssignees.issueId, issueIds), isNull(issueAssignees.deletedAt))),
		db
			.select({ issueId: issueLabels.issueId, labelId: issueLabels.labelId })
			.from(issueLabels)
			.where(and(inArray(issueLabels.issueId, issueIds), isNull(issueLabels.deletedAt)))
	]);

	const assigneesByIssue = new Map<string, string[]>();
	for (const row of assigneeRows) {
		const list = assigneesByIssue.get(row.issueId) ?? [];
		list.push(row.assigneeId);
		assigneesByIssue.set(row.issueId, list);
	}

	const labelsByIssue = new Map<string, string[]>();
	for (const row of labelRows) {
		const list = labelsByIssue.get(row.issueId) ?? [];
		list.push(row.labelId);
		labelsByIssue.set(row.issueId, list);
	}

	const subCountByParent = new Map<string, number>();
	for (const row of visibleRows) {
		if (row.issue.parentId) {
			subCountByParent.set(row.issue.parentId, (subCountByParent.get(row.issue.parentId) ?? 0) + 1);
		}
	}

	return visibleRows.map(({ issue }) => ({
		id: issue.id,
		projectId: issue.projectId,
		parentId: issue.parentId,
		stateId: issue.stateId,
		sequenceId: issue.sequenceId,
		name: issue.name,
		descriptionHtml: issue.descriptionHtml,
		priority: issue.priority,
		startDate: issue.startDate,
		targetDate: issue.targetDate,
		point: issue.point,
		sortOrder: issue.sortOrder,
		completedAt: issue.completedAt?.toISOString() ?? null,
		createdById: issue.createdById,
		createdAt: issue.createdAt.toISOString(),
		updatedAt: issue.updatedAt.toISOString(),
		assigneeIds: assigneesByIssue.get(issue.id) ?? [],
		labelIds: labelsByIssue.get(issue.id) ?? [],
		subIssueCount: subCountByParent.get(issue.id) ?? 0
	}));
}

export async function createIssue(params: {
	workspaceId: string;
	projectId: string;
	actorId: string;
	name: string;
	descriptionHtml?: string;
	stateId?: string | null;
	priority?: Priority;
	parentId?: string | null;
	startDate?: string | null;
	targetDate?: string | null;
	point?: number | null;
	assigneeIds?: string[];
	labelIds?: string[];
	isTriage?: boolean;
}) {
	// Resolve target state (default non-triage state unless specified)
	let resolvedStateId = params.stateId ?? null;
	let resolvedStateGroup: StateGroup | null = null;

	if (resolvedStateId) {
		const [st] = await db
			.select()
			.from(states)
			.where(and(eq(states.id, resolvedStateId), eq(states.projectId, params.projectId)))
			.limit(1);
		if (st) resolvedStateGroup = st.group;
	} else if (params.isTriage) {
		const [triageState] = await db
			.select()
			.from(states)
			.where(
				and(
					eq(states.projectId, params.projectId),
					eq(states.group, STATE_GROUP.TRIAGE),
					isNull(states.deletedAt)
				)
			)
			.limit(1);
		if (triageState) {
			resolvedStateId = triageState.id;
			resolvedStateGroup = triageState.group;
		}
	} else {
		const [defaultState] = await db
			.select()
			.from(states)
			.where(
				and(
					eq(states.projectId, params.projectId),
					eq(states.isDefault, true),
					ne(states.group, STATE_GROUP.TRIAGE),
					isNull(states.deletedAt)
				)
			)
			.limit(1);
		if (defaultState) {
			resolvedStateId = defaultState.id;
			resolvedStateGroup = defaultState.group;
		}
	}

	// Acquire project advisory lock for gapless sequence_id generation (Plane's pattern)
	const lockKey = uuidToAdvisoryLockKey(params.projectId);
	await db.execute(sql`SELECT pg_advisory_xact_lock(${lockKey})`);

	const [seqRow] = await db
		.select({ largest: max(issueSequences.sequence) })
		.from(issueSequences)
		.where(eq(issueSequences.projectId, params.projectId));

	const nextSequenceId = (seqRow?.largest ?? 0) + 1;

	const [sortRow] = await db
		.select({ largest: max(issues.sortOrder) })
		.from(issues)
		.where(
			and(
				eq(issues.projectId, params.projectId),
				resolvedStateId ? eq(issues.stateId, resolvedStateId) : isNull(issues.stateId),
				isNull(issues.deletedAt)
			)
		);

	const sortOrder =
		sortRow?.largest !== null && sortRow?.largest !== undefined
			? sortRow.largest + SORT_ORDER_STEP
			: DEFAULT_SORT_ORDER;

	const html = params.descriptionHtml ?? '<p></p>';
	const [created] = await db
		.insert(issues)
		.values({
			workspaceId: params.workspaceId,
			projectId: params.projectId,
			parentId: params.parentId ?? null,
			stateId: resolvedStateId,
			sequenceId: nextSequenceId,
			name: params.name.trim(),
			descriptionHtml: html,
			descriptionStripped: stripHtmlTags(html) || null,
			priority: params.priority ?? 'none',
			startDate: params.startDate ?? null,
			targetDate: params.targetDate ?? null,
			point: params.point ?? null,
			sortOrder,
			completedAt: resolveCompletedAt(resolvedStateGroup, null),
			createdById: params.actorId,
			updatedById: params.actorId
		})
		.returning();

	await db.insert(issueSequences).values({
		workspaceId: params.workspaceId,
		projectId: params.projectId,
		issueId: created.id,
		sequence: nextSequenceId
	});

	if (params.assigneeIds?.length) {
		await db.insert(issueAssignees).values(
			params.assigneeIds.map((assigneeId) => ({
				workspaceId: params.workspaceId,
				projectId: params.projectId,
				issueId: created.id,
				assigneeId
			}))
		);
	}

	if (params.labelIds?.length) {
		await db.insert(issueLabels).values(
			params.labelIds.map((labelId) => ({
				workspaceId: params.workspaceId,
				projectId: params.projectId,
				issueId: created.id,
				labelId
			}))
		);
	}

	await db.insert(issueActivities).values({
		workspaceId: params.workspaceId,
		projectId: params.projectId,
		issueId: created.id,
		actorId: params.actorId,
		verb: 'created',
		comment: 'created the work item'
	});

	return created;
}

export async function updateIssue(params: {
	workspaceId: string;
	projectId: string;
	issueId: string;
	actorId: string;
	patch: {
		name?: string;
		descriptionHtml?: string;
		stateId?: string | null;
		priority?: Priority;
		startDate?: string | null;
		targetDate?: string | null;
		point?: number | null;
		sortOrder?: number;
		parentId?: string | null;
		assigneeIds?: string[];
		labelIds?: string[];
	};
}) {
	const [existing] = await db
		.select()
		.from(issues)
		.where(
			and(
				eq(issues.id, params.issueId),
				eq(issues.projectId, params.projectId),
				isNull(issues.deletedAt)
			)
		)
		.limit(1);

	if (!existing) return null;

	const updateValues: Partial<typeof issues.$inferInsert> = {
		updatedById: params.actorId,
		updatedAt: new Date()
	};

	const activities: Array<{ field: string; oldValue: string | null; newValue: string | null }> = [];

	if (params.patch.name !== undefined && params.patch.name !== existing.name) {
		updateValues.name = params.patch.name.trim();
		activities.push({ field: 'name', oldValue: existing.name, newValue: updateValues.name });
	}

	if (params.patch.descriptionHtml !== undefined) {
		updateValues.descriptionHtml = params.patch.descriptionHtml;
		updateValues.descriptionStripped = stripHtmlTags(params.patch.descriptionHtml) || null;
		if (params.patch.descriptionHtml !== existing.descriptionHtml) {
			activities.push({ field: 'description', oldValue: null, newValue: null });
		}
	}

	if (params.patch.priority !== undefined && params.patch.priority !== existing.priority) {
		updateValues.priority = params.patch.priority;
		activities.push({
			field: 'priority',
			oldValue: existing.priority,
			newValue: params.patch.priority
		});
	}

	if (params.patch.stateId !== undefined && params.patch.stateId !== existing.stateId) {
		updateValues.stateId = params.patch.stateId;
		let nextGroup: StateGroup | null = null;
		if (params.patch.stateId) {
			const [nextState] = await db
				.select()
				.from(states)
				.where(eq(states.id, params.patch.stateId))
				.limit(1);
			nextGroup = nextState?.group ?? null;
		}
		updateValues.completedAt = resolveCompletedAt(nextGroup, existing.completedAt);
		activities.push({
			field: 'state',
			oldValue: existing.stateId,
			newValue: params.patch.stateId
		});
	}

	if (params.patch.startDate !== undefined) updateValues.startDate = params.patch.startDate;
	if (params.patch.targetDate !== undefined) updateValues.targetDate = params.patch.targetDate;
	if (params.patch.point !== undefined) updateValues.point = params.patch.point;
	if (params.patch.sortOrder !== undefined) updateValues.sortOrder = params.patch.sortOrder;
	if (params.patch.parentId !== undefined) updateValues.parentId = params.patch.parentId;

	const [updated] = await db
		.update(issues)
		.set(updateValues)
		.where(eq(issues.id, existing.id))
		.returning();

	if (params.patch.assigneeIds !== undefined) {
		await db
			.update(issueAssignees)
			.set({ deletedAt: new Date() })
			.where(and(eq(issueAssignees.issueId, existing.id), isNull(issueAssignees.deletedAt)));
		if (params.patch.assigneeIds.length > 0) {
			await db.insert(issueAssignees).values(
				params.patch.assigneeIds.map((assigneeId) => ({
					workspaceId: params.workspaceId,
					projectId: params.projectId,
					issueId: existing.id,
					assigneeId
				}))
			);
		}
		activities.push({ field: 'assignees', oldValue: null, newValue: null });
	}

	if (params.patch.labelIds !== undefined) {
		await db
			.update(issueLabels)
			.set({ deletedAt: new Date() })
			.where(and(eq(issueLabels.issueId, existing.id), isNull(issueLabels.deletedAt)));
		if (params.patch.labelIds.length > 0) {
			await db.insert(issueLabels).values(
				params.patch.labelIds.map((labelId) => ({
					workspaceId: params.workspaceId,
					projectId: params.projectId,
					issueId: existing.id,
					labelId
				}))
			);
		}
		activities.push({ field: 'labels', oldValue: null, newValue: null });
	}

	if (activities.length > 0) {
		await db.insert(issueActivities).values(
			activities.map((a) => ({
				workspaceId: params.workspaceId,
				projectId: params.projectId,
				issueId: existing.id,
				actorId: params.actorId,
				verb: 'updated',
				field: a.field,
				oldValue: a.oldValue,
				newValue: a.newValue,
				comment: `updated ${a.field}`
			}))
		);
	}

	return updated;
}

export async function getIssueDetail(projectId: string, issueId: string) {
	const [comments, activities, relations, subIssues] = await Promise.all([
		db
			.select({
				id: issueComments.id,
				commentHtml: issueComments.commentHtml,
				createdAt: issueComments.createdAt,
				actor: {
					id: users.id,
					displayName: users.displayName,
					username: users.username,
					avatarUrl: users.avatarUrl
				}
			})
			.from(issueComments)
			.leftJoin(users, eq(issueComments.actorId, users.id))
			.where(and(eq(issueComments.issueId, issueId), isNull(issueComments.deletedAt)))
			.orderBy(asc(issueComments.createdAt)),
		db
			.select({
				id: issueActivities.id,
				verb: issueActivities.verb,
				field: issueActivities.field,
				oldValue: issueActivities.oldValue,
				newValue: issueActivities.newValue,
				comment: issueActivities.comment,
				createdAt: issueActivities.createdAt,
				actorName: users.displayName
			})
			.from(issueActivities)
			.leftJoin(users, eq(issueActivities.actorId, users.id))
			.where(eq(issueActivities.issueId, issueId))
			.orderBy(desc(issueActivities.createdAt))
			.limit(50),
		db
			.select({
				id: issueRelations.id,
				relationType: issueRelations.relationType,
				relatedIssueId: issueRelations.relatedIssueId,
				relatedName: issues.name,
				relatedSequenceId: issues.sequenceId
			})
			.from(issueRelations)
			.innerJoin(issues, eq(issueRelations.relatedIssueId, issues.id))
			.where(and(eq(issueRelations.issueId, issueId), isNull(issueRelations.deletedAt))),
		db
			.select({
				id: issues.id,
				sequenceId: issues.sequenceId,
				name: issues.name,
				stateId: issues.stateId,
				priority: issues.priority
			})
			.from(issues)
			.where(
				and(
					eq(issues.projectId, projectId),
					eq(issues.parentId, issueId),
					isNull(issues.deletedAt)
				)
			)
			.orderBy(asc(issues.sortOrder))
	]);

	return { comments, activities, relations, subIssues };
}

export async function addIssueComment(params: {
	workspaceId: string;
	projectId: string;
	issueId: string;
	actorId: string;
	commentHtml: string;
}) {
	const [comment] = await db
		.insert(issueComments)
		.values({
			workspaceId: params.workspaceId,
			projectId: params.projectId,
			issueId: params.issueId,
			actorId: params.actorId,
			commentHtml: params.commentHtml,
			commentStripped: stripHtmlTags(params.commentHtml) || null
		})
		.returning();

	await db.insert(issueActivities).values({
		workspaceId: params.workspaceId,
		projectId: params.projectId,
		issueId: params.issueId,
		actorId: params.actorId,
		verb: 'created',
		field: 'comment',
		comment: 'commented on the work item'
	});

	return comment;
}

export async function addIssueRelation(params: {
	workspaceId: string;
	projectId: string;
	issueId: string;
	relatedIssueId: string;
	relationType: IssueRelationType;
}) {
	const [relation] = await db
		.insert(issueRelations)
		.values({
			workspaceId: params.workspaceId,
			projectId: params.projectId,
			issueId: params.issueId,
			relatedIssueId: params.relatedIssueId,
			relationType: params.relationType
		})
		.returning();
	return relation;
}

export async function listProjectMetadata(projectId: string) {
	const [projectStates, projectLabels] = await Promise.all([
		db
			.select()
			.from(states)
			.where(
				and(
					eq(states.projectId, projectId),
					ne(states.group, STATE_GROUP.TRIAGE),
					isNull(states.deletedAt)
				)
			)
			.orderBy(asc(states.sequence)),
		db
			.select()
			.from(labels)
			.where(and(eq(labels.projectId, projectId), isNull(labels.deletedAt)))
			.orderBy(asc(labels.name))
	]);

	return { states: projectStates, labels: projectLabels };
}
