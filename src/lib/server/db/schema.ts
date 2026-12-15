import { sql } from 'drizzle-orm';
import {
	pgTable,
	uuid,
	varchar,
	text,
	integer,
	smallint,
	doublePrecision,
	boolean,
	timestamp,
	date,
	jsonb,
	index,
	uniqueIndex,
	type AnyPgColumn
} from 'drizzle-orm/pg-core';
import type {
	DisplayFilters,
	DisplayProperties,
	IssueFilters,
	IssueRelationType,
	ModuleStatus,
	Priority,
	StateGroup
} from '#lib/constants/plane';

// ============================================================================
// USERS & SESSIONS
// ============================================================================

export const users = pgTable('users', {
	id: uuid('id').defaultRandom().primaryKey(),
	email: varchar('email', { length: 255 }).notNull().unique(),
	username: varchar('username', { length: 128 }).notNull().unique(),
	displayName: varchar('display_name', { length: 255 }).notNull(),
	passwordHash: text('password_hash').notNull(),
	avatarUrl: text('avatar_url'),
	isActive: boolean('is_active').notNull().default(true),
	isSuperuser: boolean('is_superuser').notNull().default(false),
	lastActive: timestamp('last_active', { withTimezone: true }),
	createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
	updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow()
});

export const sessions = pgTable(
	'sessions',
	{
		id: varchar('id', { length: 128 }).primaryKey(), // SHA-256 hash of session token
		userId: uuid('user_id')
			.notNull()
			.references(() => users.id, { onDelete: 'cascade' }),
		expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
		createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow()
	},
	(t) => [index('sessions_user_id_idx').on(t.userId)]
);

// ============================================================================
// WORKSPACES & MEMBERSHIPS
// ============================================================================

export const workspaces = pgTable(
	'workspaces',
	{
		id: uuid('id').defaultRandom().primaryKey(),
		name: varchar('name', { length: 80 }).notNull(),
		slug: varchar('slug', { length: 64 }).notNull().unique(),
		logoUrl: text('logo_url'),
		ownerId: uuid('owner_id')
			.notNull()
			.references(() => users.id, { onDelete: 'cascade' }),
		timezone: varchar('timezone', { length: 128 }).notNull().default('UTC'),
		backgroundColor: varchar('background_color', { length: 32 }).notNull().default('#3B82F6'),
		deletedAt: timestamp('deleted_at', { withTimezone: true }),
		createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
		updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow()
	},
	(t) => [index('workspaces_slug_idx').on(t.slug)]
);

export const workspaceMembers = pgTable(
	'workspace_members',
	{
		id: uuid('id').defaultRandom().primaryKey(),
		workspaceId: uuid('workspace_id')
			.notNull()
			.references(() => workspaces.id, { onDelete: 'cascade' }),
		memberId: uuid('member_id')
			.notNull()
			.references(() => users.id, { onDelete: 'cascade' }),
		role: smallint('role').notNull().default(15), // 20=Admin, 15=Member, 5=Guest
		isActive: boolean('is_active').notNull().default(true),
		viewProps: jsonb('view_props').$type<Record<string, unknown>>().notNull().default({}),
		deletedAt: timestamp('deleted_at', { withTimezone: true }),
		createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
		updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow()
	},
	(t) => [
		uniqueIndex('workspace_member_unique_active_idx')
			.on(t.workspaceId, t.memberId)
			.where(sql`${t.deletedAt} IS NULL`)
	]
);

// ============================================================================
// PROJECTS & MEMBERSHIPS
// ============================================================================

export const projects = pgTable(
	'projects',
	{
		id: uuid('id').defaultRandom().primaryKey(),
		workspaceId: uuid('workspace_id')
			.notNull()
			.references(() => workspaces.id, { onDelete: 'cascade' }),
		name: varchar('name', { length: 255 }).notNull(),
		identifier: varchar('identifier', { length: 12 }).notNull(),
		description: text('description').notNull().default(''),
		network: smallint('network').notNull().default(2), // 0=Secret, 2=Public
		emoji: varchar('emoji', { length: 32 }),
		projectLeadId: uuid('project_lead_id').references(() => users.id, { onDelete: 'set null' }),
		defaultAssigneeId: uuid('default_assignee_id').references(() => users.id, {
			onDelete: 'set null'
		}),
		cycleView: boolean('cycle_view').notNull().default(true),
		moduleView: boolean('module_view').notNull().default(true),
		issueViewsView: boolean('issue_views_view').notNull().default(true),
		pageView: boolean('page_view').notNull().default(true),
		intakeView: boolean('intake_view').notNull().default(true),
		guestViewAllFeatures: boolean('guest_view_all_features').notNull().default(false),
		timezone: varchar('timezone', { length: 128 }).notNull().default('UTC'),
		archivedAt: timestamp('archived_at', { withTimezone: true }),
		deletedAt: timestamp('deleted_at', { withTimezone: true }),
		createdById: uuid('created_by_id').references(() => users.id, { onDelete: 'set null' }),
		createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
		updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow()
	},
	(t) => [
		uniqueIndex('project_unique_identifier_active_idx')
			.on(t.workspaceId, t.identifier)
			.where(sql`${t.deletedAt} IS NULL`),
		uniqueIndex('project_unique_name_active_idx')
			.on(t.workspaceId, t.name)
			.where(sql`${t.deletedAt} IS NULL`),
		index('projects_workspace_id_idx').on(t.workspaceId)
	]
);

export const projectMembers = pgTable(
	'project_members',
	{
		id: uuid('id').defaultRandom().primaryKey(),
		workspaceId: uuid('workspace_id')
			.notNull()
			.references(() => workspaces.id, { onDelete: 'cascade' }),
		projectId: uuid('project_id')
			.notNull()
			.references(() => projects.id, { onDelete: 'cascade' }),
		memberId: uuid('member_id')
			.notNull()
			.references(() => users.id, { onDelete: 'cascade' }),
		role: smallint('role').notNull().default(15), // 20=Admin, 15=Member, 5=Guest
		isActive: boolean('is_active').notNull().default(true),
		sortOrder: doublePrecision('sort_order').notNull().default(65535),
		deletedAt: timestamp('deleted_at', { withTimezone: true }),
		createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
		updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow()
	},
	(t) => [
		uniqueIndex('project_member_unique_active_idx')
			.on(t.projectId, t.memberId)
			.where(sql`${t.deletedAt} IS NULL`)
	]
);

// ============================================================================
// WORKFLOW STATES & LABELS
// ============================================================================

export const states = pgTable(
	'states',
	{
		id: uuid('id').defaultRandom().primaryKey(),
		workspaceId: uuid('workspace_id')
			.notNull()
			.references(() => workspaces.id, { onDelete: 'cascade' }),
		projectId: uuid('project_id')
			.notNull()
			.references(() => projects.id, { onDelete: 'cascade' }),
		name: varchar('name', { length: 255 }).notNull(),
		slug: varchar('slug', { length: 128 }).notNull(),
		description: text('description').notNull().default(''),
		color: varchar('color', { length: 32 }).notNull().default('#60646C'),
		sequence: doublePrecision('sequence').notNull().default(65535),
		group: varchar('group', { length: 20 }).$type<StateGroup>().notNull().default('backlog'),
		isDefault: boolean('is_default').notNull().default(false),
		isTriage: boolean('is_triage').notNull().default(false),
		deletedAt: timestamp('deleted_at', { withTimezone: true }),
		createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
		updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow()
	},
	(t) => [
		uniqueIndex('state_unique_name_project_active_idx')
			.on(t.projectId, t.name)
			.where(sql`${t.deletedAt} IS NULL`),
		index('states_project_id_idx').on(t.projectId)
	]
);

export const labels = pgTable(
	'labels',
	{
		id: uuid('id').defaultRandom().primaryKey(),
		workspaceId: uuid('workspace_id')
			.notNull()
			.references(() => workspaces.id, { onDelete: 'cascade' }),
		projectId: uuid('project_id').references(() => projects.id, { onDelete: 'cascade' }),
		name: varchar('name', { length: 255 }).notNull(),
		description: text('description').notNull().default(''),
		color: varchar('color', { length: 32 }).notNull().default('#6366F1'),
		sortOrder: doublePrecision('sort_order').notNull().default(65535),
		deletedAt: timestamp('deleted_at', { withTimezone: true }),
		createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
		updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow()
	},
	(t) => [index('labels_project_id_idx').on(t.projectId)]
);

// ============================================================================
// ISSUES (WORK ITEMS), SEQUENCES, RELATIONS, COMMENTS, ACTIVITIES
// ============================================================================

export const issues = pgTable(
	'issues',
	{
		id: uuid('id').defaultRandom().primaryKey(),
		workspaceId: uuid('workspace_id')
			.notNull()
			.references(() => workspaces.id, { onDelete: 'cascade' }),
		projectId: uuid('project_id')
			.notNull()
			.references(() => projects.id, { onDelete: 'cascade' }),
		parentId: uuid('parent_id').references((): AnyPgColumn => issues.id, { onDelete: 'cascade' }),
		stateId: uuid('state_id').references(() => states.id, { onDelete: 'set null' }),
		sequenceId: integer('sequence_id').notNull().default(1),
		name: varchar('name', { length: 255 }).notNull(),
		descriptionHtml: text('description_html').notNull().default('<p></p>'),
		descriptionJson: jsonb('description_json').$type<Record<string, unknown>>().notNull().default({}),
		descriptionStripped: text('description_stripped'),
		priority: varchar('priority', { length: 20 }).$type<Priority>().notNull().default('none'),
		startDate: date('start_date'),
		targetDate: date('target_date'),
		point: integer('point'),
		sortOrder: doublePrecision('sort_order').notNull().default(65535),
		completedAt: timestamp('completed_at', { withTimezone: true }),
		archivedAt: date('archived_at'),
		isDraft: boolean('is_draft').notNull().default(false),
		createdById: uuid('created_by_id').references(() => users.id, { onDelete: 'set null' }),
		updatedById: uuid('updated_by_id').references(() => users.id, { onDelete: 'set null' }),
		deletedAt: timestamp('deleted_at', { withTimezone: true }),
		createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
		updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow()
	},
	(t) => [
		index('issues_project_id_idx').on(t.projectId),
		index('issues_state_id_idx').on(t.stateId),
		index('issues_parent_id_idx').on(t.parentId),
		index('issues_project_seq_idx').on(t.projectId, t.sequenceId)
	]
);

export const issueSequences = pgTable(
	'issue_sequences',
	{
		id: uuid('id').defaultRandom().primaryKey(),
		workspaceId: uuid('workspace_id')
			.notNull()
			.references(() => workspaces.id, { onDelete: 'cascade' }),
		projectId: uuid('project_id')
			.notNull()
			.references(() => projects.id, { onDelete: 'cascade' }),
		issueId: uuid('issue_id').references(() => issues.id, { onDelete: 'set null' }),
		sequence: integer('sequence').notNull().default(1),
		createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow()
	},
	(t) => [index('issue_sequences_project_seq_idx').on(t.projectId, t.sequence)]
);

export const issueAssignees = pgTable(
	'issue_assignees',
	{
		id: uuid('id').defaultRandom().primaryKey(),
		workspaceId: uuid('workspace_id')
			.notNull()
			.references(() => workspaces.id, { onDelete: 'cascade' }),
		projectId: uuid('project_id')
			.notNull()
			.references(() => projects.id, { onDelete: 'cascade' }),
		issueId: uuid('issue_id')
			.notNull()
			.references(() => issues.id, { onDelete: 'cascade' }),
		assigneeId: uuid('assignee_id')
			.notNull()
			.references(() => users.id, { onDelete: 'cascade' }),
		deletedAt: timestamp('deleted_at', { withTimezone: true }),
		createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow()
	},
	(t) => [
		uniqueIndex('issue_assignee_unique_active_idx')
			.on(t.issueId, t.assigneeId)
			.where(sql`${t.deletedAt} IS NULL`)
	]
);

export const issueLabels = pgTable(
	'issue_labels',
	{
		id: uuid('id').defaultRandom().primaryKey(),
		workspaceId: uuid('workspace_id')
			.notNull()
			.references(() => workspaces.id, { onDelete: 'cascade' }),
		projectId: uuid('project_id')
			.notNull()
			.references(() => projects.id, { onDelete: 'cascade' }),
		issueId: uuid('issue_id')
			.notNull()
			.references(() => issues.id, { onDelete: 'cascade' }),
		labelId: uuid('label_id')
			.notNull()
			.references(() => labels.id, { onDelete: 'cascade' }),
		deletedAt: timestamp('deleted_at', { withTimezone: true }),
		createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow()
	},
	(t) => [
		uniqueIndex('issue_label_unique_active_idx')
			.on(t.issueId, t.labelId)
			.where(sql`${t.deletedAt} IS NULL`)
	]
);

export const issueRelations = pgTable(
	'issue_relations',
	{
		id: uuid('id').defaultRandom().primaryKey(),
		workspaceId: uuid('workspace_id')
			.notNull()
			.references(() => workspaces.id, { onDelete: 'cascade' }),
		projectId: uuid('project_id')
			.notNull()
			.references(() => projects.id, { onDelete: 'cascade' }),
		issueId: uuid('issue_id')
			.notNull()
			.references(() => issues.id, { onDelete: 'cascade' }),
		relatedIssueId: uuid('related_issue_id')
			.notNull()
			.references(() => issues.id, { onDelete: 'cascade' }),
		relationType: varchar('relation_type', { length: 24 })
			.$type<IssueRelationType>()
			.notNull()
			.default('relates_to'),
		deletedAt: timestamp('deleted_at', { withTimezone: true }),
		createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow()
	},
	(t) => [
		uniqueIndex('issue_relation_unique_active_idx')
			.on(t.issueId, t.relatedIssueId)
			.where(sql`${t.deletedAt} IS NULL`)
	]
);

export const issueComments = pgTable(
	'issue_comments',
	{
		id: uuid('id').defaultRandom().primaryKey(),
		workspaceId: uuid('workspace_id')
			.notNull()
			.references(() => workspaces.id, { onDelete: 'cascade' }),
		projectId: uuid('project_id')
			.notNull()
			.references(() => projects.id, { onDelete: 'cascade' }),
		issueId: uuid('issue_id')
			.notNull()
			.references(() => issues.id, { onDelete: 'cascade' }),
		actorId: uuid('actor_id').references(() => users.id, { onDelete: 'set null' }),
		commentHtml: text('comment_html').notNull(),
		commentStripped: text('comment_stripped'),
		access: varchar('access', { length: 20 }).notNull().default('INTERNAL'),
		deletedAt: timestamp('deleted_at', { withTimezone: true }),
		createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
		updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow()
	},
	(t) => [index('issue_comments_issue_id_idx').on(t.issueId)]
);

export const issueActivities = pgTable(
	'issue_activities',
	{
		id: uuid('id').defaultRandom().primaryKey(),
		workspaceId: uuid('workspace_id')
			.notNull()
			.references(() => workspaces.id, { onDelete: 'cascade' }),
		projectId: uuid('project_id')
			.notNull()
			.references(() => projects.id, { onDelete: 'cascade' }),
		issueId: uuid('issue_id')
			.notNull()
			.references(() => issues.id, { onDelete: 'cascade' }),
		actorId: uuid('actor_id').references(() => users.id, { onDelete: 'set null' }),
		verb: varchar('verb', { length: 32 }).notNull().default('updated'),
		field: varchar('field', { length: 64 }),
		oldValue: text('old_value'),
		newValue: text('new_value'),
		comment: text('comment').notNull().default(''),
		createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow()
	},
	(t) => [index('issue_activities_issue_id_idx').on(t.issueId)]
);

// ============================================================================
// CYCLES (SPRINTS) & MODULES (EPICS)
// ============================================================================

export const cycles = pgTable(
	'cycles',
	{
		id: uuid('id').defaultRandom().primaryKey(),
		workspaceId: uuid('workspace_id')
			.notNull()
			.references(() => workspaces.id, { onDelete: 'cascade' }),
		projectId: uuid('project_id')
			.notNull()
			.references(() => projects.id, { onDelete: 'cascade' }),
		name: varchar('name', { length: 255 }).notNull(),
		description: text('description').notNull().default(''),
		startDate: timestamp('start_date', { withTimezone: true }),
		endDate: timestamp('end_date', { withTimezone: true }),
		ownedById: uuid('owned_by_id')
			.notNull()
			.references(() => users.id, { onDelete: 'cascade' }),
		sortOrder: doublePrecision('sort_order').notNull().default(65535),
		progressSnapshot: jsonb('progress_snapshot')
			.$type<Record<string, unknown>>()
			.notNull()
			.default({}),
		archivedAt: timestamp('archived_at', { withTimezone: true }),
		deletedAt: timestamp('deleted_at', { withTimezone: true }),
		createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
		updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow()
	},
	(t) => [index('cycles_project_id_idx').on(t.projectId)]
);

export const cycleIssues = pgTable(
	'cycle_issues',
	{
		id: uuid('id').defaultRandom().primaryKey(),
		workspaceId: uuid('workspace_id')
			.notNull()
			.references(() => workspaces.id, { onDelete: 'cascade' }),
		projectId: uuid('project_id')
			.notNull()
			.references(() => projects.id, { onDelete: 'cascade' }),
		cycleId: uuid('cycle_id')
			.notNull()
			.references(() => cycles.id, { onDelete: 'cascade' }),
		issueId: uuid('issue_id')
			.notNull()
			.references(() => issues.id, { onDelete: 'cascade' }),
		deletedAt: timestamp('deleted_at', { withTimezone: true }),
		createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow()
	},
	(t) => [
		uniqueIndex('cycle_issue_unique_active_idx')
			.on(t.cycleId, t.issueId)
			.where(sql`${t.deletedAt} IS NULL`)
	]
);

export const modules = pgTable(
	'modules',
	{
		id: uuid('id').defaultRandom().primaryKey(),
		workspaceId: uuid('workspace_id')
			.notNull()
			.references(() => workspaces.id, { onDelete: 'cascade' }),
		projectId: uuid('project_id')
			.notNull()
			.references(() => projects.id, { onDelete: 'cascade' }),
		name: varchar('name', { length: 255 }).notNull(),
		description: text('description').notNull().default(''),
		startDate: date('start_date'),
		targetDate: date('target_date'),
		status: varchar('status', { length: 24 }).$type<ModuleStatus>().notNull().default('planned'),
		leadId: uuid('lead_id').references(() => users.id, { onDelete: 'set null' }),
		sortOrder: doublePrecision('sort_order').notNull().default(65535),
		archivedAt: timestamp('archived_at', { withTimezone: true }),
		deletedAt: timestamp('deleted_at', { withTimezone: true }),
		createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
		updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow()
	},
	(t) => [
		uniqueIndex('module_unique_name_project_active_idx')
			.on(t.projectId, t.name)
			.where(sql`${t.deletedAt} IS NULL`),
		index('modules_project_id_idx').on(t.projectId)
	]
);

export const moduleIssues = pgTable(
	'module_issues',
	{
		id: uuid('id').defaultRandom().primaryKey(),
		workspaceId: uuid('workspace_id')
			.notNull()
			.references(() => workspaces.id, { onDelete: 'cascade' }),
		projectId: uuid('project_id')
			.notNull()
			.references(() => projects.id, { onDelete: 'cascade' }),
		moduleId: uuid('module_id')
			.notNull()
			.references(() => modules.id, { onDelete: 'cascade' }),
		issueId: uuid('issue_id')
			.notNull()
			.references(() => issues.id, { onDelete: 'cascade' }),
		deletedAt: timestamp('deleted_at', { withTimezone: true }),
		createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow()
	},
	(t) => [
		uniqueIndex('module_issue_unique_active_idx')
			.on(t.moduleId, t.issueId)
			.where(sql`${t.deletedAt} IS NULL`)
	]
);

// ============================================================================
// INTAKE (TRIAGE), SAVED VIEWS & PAGES (WIKI)
// ============================================================================

export const intakeIssues = pgTable(
	'intake_issues',
	{
		id: uuid('id').defaultRandom().primaryKey(),
		workspaceId: uuid('workspace_id')
			.notNull()
			.references(() => workspaces.id, { onDelete: 'cascade' }),
		projectId: uuid('project_id')
			.notNull()
			.references(() => projects.id, { onDelete: 'cascade' }),
		issueId: uuid('issue_id')
			.notNull()
			.references(() => issues.id, { onDelete: 'cascade' }),
		status: smallint('status').notNull().default(-2), // -2=Pending,-1=Rejected,0=Snoozed,1=Accepted,2=Duplicate
		snoozedTill: timestamp('snoozed_till', { withTimezone: true }),
		duplicateToId: uuid('duplicate_to_id').references(() => issues.id, { onDelete: 'set null' }),
		source: varchar('source', { length: 64 }).notNull().default('IN_APP'),
		deletedAt: timestamp('deleted_at', { withTimezone: true }),
		createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
		updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow()
	},
	(t) => [
		index('intake_issues_project_id_idx').on(t.projectId),
		index('intake_issues_snoozed_idx')
			.on(t.snoozedTill)
			.where(sql`${t.status} = 0`)
	]
);

export const issueViews = pgTable(
	'issue_views',
	{
		id: uuid('id').defaultRandom().primaryKey(),
		workspaceId: uuid('workspace_id')
			.notNull()
			.references(() => workspaces.id, { onDelete: 'cascade' }),
		projectId: uuid('project_id').references(() => projects.id, { onDelete: 'cascade' }),
		name: varchar('name', { length: 255 }).notNull(),
		description: text('description').notNull().default(''),
		filters: jsonb('filters').$type<IssueFilters>().notNull().default({}),
		displayFilters: jsonb('display_filters').$type<DisplayFilters>(),
		displayProperties: jsonb('display_properties').$type<DisplayProperties>(),
		access: smallint('access').notNull().default(1), // 0=Private, 1=Public
		ownedById: uuid('owned_by_id')
			.notNull()
			.references(() => users.id, { onDelete: 'cascade' }),
		isLocked: boolean('is_locked').notNull().default(false),
		sortOrder: doublePrecision('sort_order').notNull().default(65535),
		deletedAt: timestamp('deleted_at', { withTimezone: true }),
		createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
		updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow()
	},
	(t) => [index('issue_views_project_id_idx').on(t.projectId)]
);

export const pages = pgTable(
	'pages',
	{
		id: uuid('id').defaultRandom().primaryKey(),
		workspaceId: uuid('workspace_id')
			.notNull()
			.references(() => workspaces.id, { onDelete: 'cascade' }),
		projectId: uuid('project_id').references(() => projects.id, { onDelete: 'cascade' }),
		parentId: uuid('parent_id').references((): AnyPgColumn => pages.id, { onDelete: 'cascade' }),
		name: text('name').notNull().default('Untitled'),
		descriptionHtml: text('description_html').notNull().default('<p></p>'),
		descriptionJson: jsonb('description_json').$type<Record<string, unknown>>().notNull().default({}),
		descriptionStripped: text('description_stripped'),
		ownedById: uuid('owned_by_id')
			.notNull()
			.references(() => users.id, { onDelete: 'cascade' }),
		access: smallint('access').notNull().default(0), // 0=Public, 1=Private
		isLocked: boolean('is_locked').notNull().default(false),
		sortOrder: doublePrecision('sort_order').notNull().default(65535),
		archivedAt: date('archived_at'),
		deletedAt: timestamp('deleted_at', { withTimezone: true }),
		createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
		updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow()
	},
	(t) => [index('pages_project_id_idx').on(t.projectId)]
);

// ============================================================================
// NOTIFICATIONS, WEBHOOKS & PUBLIC API TOKENS (PHASE 3)
// ============================================================================

export const notifications = pgTable(
	'notifications',
	{
		id: uuid('id').defaultRandom().primaryKey(),
		workspaceId: uuid('workspace_id')
			.notNull()
			.references(() => workspaces.id, { onDelete: 'cascade' }),
		projectId: uuid('project_id').references(() => projects.id, { onDelete: 'cascade' }),
		receiverId: uuid('receiver_id')
			.notNull()
			.references(() => users.id, { onDelete: 'cascade' }),
		triggeredById: uuid('triggered_by_id').references(() => users.id, { onDelete: 'set null' }),
		entityName: varchar('entity_name', { length: 64 }).notNull().default('issue'),
		entityIdentifier: uuid('entity_identifier'),
		title: text('title').notNull(),
		message: text('message').notNull().default(''),
		readAt: timestamp('read_at', { withTimezone: true }),
		archivedAt: timestamp('archived_at', { withTimezone: true }),
		deletedAt: timestamp('deleted_at', { withTimezone: true }),
		createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow()
	},
	(t) => [index('notifications_receiver_id_idx').on(t.receiverId, t.workspaceId)]
);

export const webhooks = pgTable(
	'webhooks',
	{
		id: uuid('id').defaultRandom().primaryKey(),
		workspaceId: uuid('workspace_id')
			.notNull()
			.references(() => workspaces.id, { onDelete: 'cascade' }),
		url: text('url').notNull(),
		secretKey: varchar('secret_key', { length: 128 }).notNull(),
		isActive: boolean('is_active').notNull().default(true),
		project: boolean('project').notNull().default(true),
		issue: boolean('issue').notNull().default(true),
		cycle: boolean('cycle').notNull().default(true),
		module: boolean('module').notNull().default(true),
		issueComment: boolean('issue_comment').notNull().default(true),
		createdById: uuid('created_by_id').references(() => users.id, { onDelete: 'set null' }),
		deletedAt: timestamp('deleted_at', { withTimezone: true }),
		createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
		updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow()
	},
	(t) => [index('webhooks_workspace_id_idx').on(t.workspaceId)]
);

export const webhookLogs = pgTable(
	'webhook_logs',
	{
		id: uuid('id').defaultRandom().primaryKey(),
		workspaceId: uuid('workspace_id')
			.notNull()
			.references(() => workspaces.id, { onDelete: 'cascade' }),
		webhookId: uuid('webhook_id')
			.notNull()
			.references(() => webhooks.id, { onDelete: 'cascade' }),
		eventType: varchar('event_type', { length: 64 }).notNull(),
		requestBody: text('request_body').notNull(),
		responseStatus: varchar('response_status', { length: 32 }).notNull(),
		responseBody: text('response_body').notNull().default(''),
		createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow()
	},
	(t) => [index('webhook_logs_webhook_id_idx').on(t.webhookId)]
);

export const apiTokens = pgTable(
	'api_tokens',
	{
		id: uuid('id').defaultRandom().primaryKey(),
		workspaceId: uuid('workspace_id')
			.notNull()
			.references(() => workspaces.id, { onDelete: 'cascade' }),
		userId: uuid('user_id')
			.notNull()
			.references(() => users.id, { onDelete: 'cascade' }),
		label: varchar('label', { length: 255 }).notNull(),
		description: text('description').notNull().default(''),
		tokenPrefix: varchar('token_prefix', { length: 24 }).notNull(),
		tokenHash: varchar('token_hash', { length: 128 }).notNull().unique(),
		isActive: boolean('is_active').notNull().default(true),
		lastUsedAt: timestamp('last_used_at', { withTimezone: true }),
		expiredAt: timestamp('expired_at', { withTimezone: true }),
		createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow()
	},
	(t) => [index('api_tokens_workspace_id_idx').on(t.workspaceId)]
);

// ============================================================================
// PUBLIC SPACES (DEPLOY BOARDS) & VOTES (PHASE 4)
// ============================================================================

export const deployBoards = pgTable(
	'deploy_boards',
	{
		id: uuid('id').defaultRandom().primaryKey(),
		workspaceId: uuid('workspace_id')
			.notNull()
			.references(() => workspaces.id, { onDelete: 'cascade' }),
		projectId: uuid('project_id')
			.notNull()
			.references(() => projects.id, { onDelete: 'cascade' }),
		isPublished: boolean('is_published').notNull().default(false),
		isCommentsEnabled: boolean('is_comments_enabled').notNull().default(false),
		isVotesEnabled: boolean('is_votes_enabled').notNull().default(true),
		deletedAt: timestamp('deleted_at', { withTimezone: true }),
		createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
		updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow()
	},
	(t) => [
		uniqueIndex('deploy_board_project_unique_active_idx')
			.on(t.projectId)
			.where(sql`${t.deletedAt} IS NULL`)
	]
);

export const issueVotes = pgTable(
	'issue_votes',
	{
		id: uuid('id').defaultRandom().primaryKey(),
		workspaceId: uuid('workspace_id')
			.notNull()
			.references(() => workspaces.id, { onDelete: 'cascade' }),
		projectId: uuid('project_id')
			.notNull()
			.references(() => projects.id, { onDelete: 'cascade' }),
		issueId: uuid('issue_id')
			.notNull()
			.references(() => issues.id, { onDelete: 'cascade' }),
		actorId: uuid('actor_id')
			.notNull()
			.references(() => users.id, { onDelete: 'cascade' }),
		vote: smallint('vote').notNull().default(1), // 1=upvote, -1=downvote
		createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow()
	},
	(t) => [uniqueIndex('issue_vote_unique_idx').on(t.issueId, t.actorId)]
);

// ============================================================================
// INVITATIONS, ESTIMATES & REACTIONS (PHASE 6)
// ============================================================================

export const workspaceInvites = pgTable(
	'workspace_invites',
	{
		id: uuid('id').defaultRandom().primaryKey(),
		workspaceId: uuid('workspace_id')
			.notNull()
			.references(() => workspaces.id, { onDelete: 'cascade' }),
		email: varchar('email', { length: 255 }).notNull(),
		role: smallint('role').notNull().default(15), // 20=Admin, 15=Member, 5=Guest
		token: varchar('token', { length: 128 }).notNull().unique(),
		accepted: boolean('accepted').notNull().default(false),
		respondedAt: timestamp('responded_at', { withTimezone: true }),
		invitedById: uuid('invited_by_id').references(() => users.id, { onDelete: 'set null' }),
		deletedAt: timestamp('deleted_at', { withTimezone: true }),
		createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow()
	},
	(t) => [
		uniqueIndex('workspace_invite_unique_active_idx')
			.on(t.workspaceId, t.email)
			.where(sql`${t.deletedAt} IS NULL`)
	]
);

export const estimates = pgTable(
	'estimates',
	{
		id: uuid('id').defaultRandom().primaryKey(),
		workspaceId: uuid('workspace_id')
			.notNull()
			.references(() => workspaces.id, { onDelete: 'cascade' }),
		projectId: uuid('project_id')
			.notNull()
			.references(() => projects.id, { onDelete: 'cascade' }),
		name: varchar('name', { length: 128 }).notNull(),
		type: varchar('type', { length: 32 }).notNull().default('points'), // points | categories | time
		points: jsonb('points').$type<Array<{ key: number; value: string }>>().notNull().default([]),
		deletedAt: timestamp('deleted_at', { withTimezone: true }),
		createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow()
	},
	(t) => [index('estimates_project_id_idx').on(t.projectId)]
);

export const issueReactions = pgTable(
	'issue_reactions',
	{
		id: uuid('id').defaultRandom().primaryKey(),
		workspaceId: uuid('workspace_id')
			.notNull()
			.references(() => workspaces.id, { onDelete: 'cascade' }),
		projectId: uuid('project_id')
			.notNull()
			.references(() => projects.id, { onDelete: 'cascade' }),
		issueId: uuid('issue_id')
			.notNull()
			.references(() => issues.id, { onDelete: 'cascade' }),
		actorId: uuid('actor_id')
			.notNull()
			.references(() => users.id, { onDelete: 'cascade' }),
		reaction: varchar('reaction', { length: 32 }).notNull(),
		createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow()
	},
	(t) => [uniqueIndex('issue_reaction_unique_idx').on(t.issueId, t.actorId, t.reaction)]
);

export type User = typeof users.$inferSelect;
export type Workspace = typeof workspaces.$inferSelect;
export type WorkspaceMember = typeof workspaceMembers.$inferSelect;
export type Project = typeof projects.$inferSelect;
export type ProjectMember = typeof projectMembers.$inferSelect;
export type State = typeof states.$inferSelect;
export type Label = typeof labels.$inferSelect;
export type Issue = typeof issues.$inferSelect;
export type IssueComment = typeof issueComments.$inferSelect;
export type IssueActivity = typeof issueActivities.$inferSelect;
export type Cycle = typeof cycles.$inferSelect;
export type Module = typeof modules.$inferSelect;
export type IntakeIssue = typeof intakeIssues.$inferSelect;
export type IssueView = typeof issueViews.$inferSelect;
export type Page = typeof pages.$inferSelect;
export type Notification = typeof notifications.$inferSelect;
export type Webhook = typeof webhooks.$inferSelect;
export type WebhookLog = typeof webhookLogs.$inferSelect;
export type ApiToken = typeof apiTokens.$inferSelect;
export type DeployBoard = typeof deployBoards.$inferSelect;
export type IssueVote = typeof issueVotes.$inferSelect;
export type WorkspaceInvite = typeof workspaceInvites.$inferSelect;
export type Estimate = typeof estimates.$inferSelect;
export type IssueReaction = typeof issueReactions.$inferSelect;
