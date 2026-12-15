export const ROLE = {
	ADMIN: 20,
	MEMBER: 15,
	GUEST: 5
} as const;

export type RoleValue = (typeof ROLE)[keyof typeof ROLE];

export const ROLE_LABELS: Record<RoleValue, string> = {
	[ROLE.ADMIN]: 'Admin',
	[ROLE.MEMBER]: 'Member',
	[ROLE.GUEST]: 'Guest'
};

export const STATE_GROUP = {
	BACKLOG: 'backlog',
	UNSTARTED: 'unstarted',
	STARTED: 'started',
	COMPLETED: 'completed',
	CANCELLED: 'cancelled',
	TRIAGE: 'triage'
} as const;

export type StateGroup = (typeof STATE_GROUP)[keyof typeof STATE_GROUP];

export const PRIORITY = {
	URGENT: 'urgent',
	HIGH: 'high',
	MEDIUM: 'medium',
	LOW: 'low',
	NONE: 'none'
} as const;

export type Priority = (typeof PRIORITY)[keyof typeof PRIORITY];

export const PRIORITY_ORDER: Priority[] = ['urgent', 'high', 'medium', 'low', 'none'];

export const ISSUE_RELATION_TYPE = {
	BLOCKED_BY: 'blocked_by',
	RELATES_TO: 'relates_to',
	DUPLICATE: 'duplicate',
	START_BEFORE: 'start_before',
	FINISH_BEFORE: 'finish_before'
} as const;

export type IssueRelationType = (typeof ISSUE_RELATION_TYPE)[keyof typeof ISSUE_RELATION_TYPE];

export const REVERSE_RELATION_MAP: Record<IssueRelationType, string> = {
	blocked_by: 'blocking',
	relates_to: 'relates_to',
	duplicate: 'duplicate',
	start_before: 'start_after',
	finish_before: 'finish_after'
};

export const MODULE_STATUS = {
	BACKLOG: 'backlog',
	PLANNED: 'planned',
	IN_PROGRESS: 'in-progress',
	PAUSED: 'paused',
	COMPLETED: 'completed',
	CANCELLED: 'cancelled'
} as const;

export type ModuleStatus = (typeof MODULE_STATUS)[keyof typeof MODULE_STATUS];

export const INTAKE_STATUS = {
	PENDING: -2,
	REJECTED: -1,
	SNOOZED: 0,
	ACCEPTED: 1,
	DUPLICATE: 2
} as const;

export type IntakeStatus = (typeof INTAKE_STATUS)[keyof typeof INTAKE_STATUS];

export const INTAKE_STATUS_LABELS: Record<IntakeStatus, string> = {
	[-2]: 'Pending',
	[-1]: 'Rejected',
	[0]: 'Snoozed',
	[1]: 'Accepted',
	[2]: 'Duplicate'
};

export const PROJECT_NETWORK = {
	SECRET: 0,
	PUBLIC: 2
} as const;

export type LayoutMode = 'list' | 'kanban' | 'spreadsheet' | 'calendar' | 'gantt';

export const DEFAULT_STATES: Array<{
	name: string;
	color: string;
	sequence: number;
	group: StateGroup;
	isDefault: boolean;
	isTriage: boolean;
}> = [
	{
		name: 'Backlog',
		color: '#60646C',
		sequence: 15000,
		group: STATE_GROUP.BACKLOG,
		isDefault: true,
		isTriage: false
	},
	{
		name: 'Todo',
		color: '#3B82F6',
		sequence: 25000,
		group: STATE_GROUP.UNSTARTED,
		isDefault: false,
		isTriage: false
	},
	{
		name: 'In Progress',
		color: '#F59E0B',
		sequence: 35000,
		group: STATE_GROUP.STARTED,
		isDefault: false,
		isTriage: false
	},
	{
		name: 'Done',
		color: '#10B981',
		sequence: 45000,
		group: STATE_GROUP.COMPLETED,
		isDefault: false,
		isTriage: false
	},
	{
		name: 'Cancelled',
		color: '#9AA4BC',
		sequence: 55000,
		group: STATE_GROUP.CANCELLED,
		isDefault: false,
		isTriage: false
	},
	{
		name: 'Triage',
		color: '#6366F1',
		sequence: 65000,
		group: STATE_GROUP.TRIAGE,
		isDefault: false,
		isTriage: true
	}
];

export const RESTRICTED_WORKSPACE_SLUGS = new Set([
	'api',
	'auth',
	'admin',
	'god-mode',
	'spaces',
	'live',
	'sign-in',
	'sign-up',
	'sign-out',
	'create-workspace',
	'onboarding',
	'invitations',
	'settings',
	'profile'
]);

export interface IssueFilters {
	priority?: Priority[];
	state?: string[];
	stateGroup?: StateGroup[];
	assignees?: string[];
	labels?: string[];
	search?: string;
}

export interface DisplayFilters {
	groupBy: 'state' | 'priority' | 'none';
	orderBy: 'sort_order' | '-created_at' | 'priority' | 'target_date';
	layout: LayoutMode;
	showEmptyGroups: boolean;
	subIssues: boolean;
}

export interface DisplayProperties {
	key: boolean;
	state: boolean;
	priority: boolean;
	assignee: boolean;
	labels: boolean;
	dueDate: boolean;
	startDate: boolean;
	subIssueCount: boolean;
}

export const DEFAULT_DISPLAY_FILTERS: DisplayFilters = {
	groupBy: 'state',
	orderBy: 'sort_order',
	layout: 'kanban',
	showEmptyGroups: true,
	subIssues: true
};

export const DEFAULT_DISPLAY_PROPERTIES: DisplayProperties = {
	key: true,
	state: true,
	priority: true,
	assignee: true,
	labels: true,
	dueDate: true,
	startDate: false,
	subIssueCount: true
};
