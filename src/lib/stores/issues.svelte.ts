import type {
	DisplayFilters,
	IssueFilters,
	LayoutMode,
	Priority,
	StateGroup
} from '#lib/constants/plane';
import { DEFAULT_DISPLAY_FILTERS, PRIORITY_ORDER } from '#lib/constants/plane';
import type { HydratedIssue } from '#lib/server/services/issue';
import { computeInsertedSortOrder } from '#lib/utils/ordering';

export interface ProjectStateItem {
	id: string;
	name: string;
	color: string;
	sequence: number;
	group: StateGroup;
	isDefault: boolean;
}

export interface ProjectLabelItem {
	id: string;
	name: string;
	color: string;
}

export class ProjectIssuesStore {
	workspaceSlug: string;
	projectId: string;
	projectIdentifier: string;

	// Normalized entity map mirroring Plane's MobX IssueStore
	issuesMap = $state<Record<string, HydratedIssue>>({});
	issuesIdentifierMap = $state<Record<string, string>>({});
	states = $state<ProjectStateItem[]>([]);
	labels = $state<ProjectLabelItem[]>([]);

	filters = $state<IssueFilters>({});
	displayFilters = $state<DisplayFilters>({ ...DEFAULT_DISPLAY_FILTERS });
	selectedIssueId = $state<string | null>(null);
	selectedIdsMap = $state<Record<string, boolean>>({});
	isLive = $state(false);

	constructor(params: {
		workspaceSlug: string;
		projectId: string;
		projectIdentifier: string;
		initialIssues: HydratedIssue[];
		states: ProjectStateItem[];
		labels: ProjectLabelItem[];
	}) {
		this.workspaceSlug = params.workspaceSlug;
		this.projectId = params.projectId;
		this.projectIdentifier = params.projectIdentifier;
		this.states = params.states;
		this.labels = params.labels;
		this.hydrate(params.initialIssues);
	}

	hydrate(list: HydratedIssue[]) {
		const map: Record<string, HydratedIssue> = {};
		const idMap: Record<string, string> = {};
		for (const item of list) {
			map[item.id] = item;
			idMap[`${this.projectIdentifier}-${item.sequenceId}`] = item.id;
		}
		this.issuesMap = map;
		this.issuesIdentifierMap = idMap;
	}

	get allIssues(): HydratedIssue[] {
		return Object.values(this.issuesMap);
	}

	get filteredIssues(): HydratedIssue[] {
		const query = this.filters.search?.trim().toLowerCase() ?? '';
		const filtered = this.allIssues.filter((issue) => {
			if (!this.displayFilters.subIssues && issue.parentId) return false;
			if (this.filters.priority?.length && !this.filters.priority.includes(issue.priority)) {
				return false;
			}
			if (
				this.filters.state?.length &&
				(!issue.stateId || !this.filters.state.includes(issue.stateId))
			) {
				return false;
			}
			if (
				this.filters.labels?.length &&
				!this.filters.labels.some((lid) => issue.labelIds.includes(lid))
			) {
				return false;
			}
			if (query) {
				const key = `${this.projectIdentifier}-${issue.sequenceId}`.toLowerCase();
				if (!issue.name.toLowerCase().includes(query) && !key.includes(query)) {
					return false;
				}
			}
			return true;
		});

		const orderBy = this.displayFilters.orderBy;
		return [...filtered].sort((a, b) => {
			if (orderBy === 'sort_order') return a.sortOrder - b.sortOrder;
			if (orderBy === '-created_at') return b.createdAt.localeCompare(a.createdAt);
			if (orderBy === 'priority') {
				return PRIORITY_ORDER.indexOf(a.priority) - PRIORITY_ORDER.indexOf(b.priority);
			}
			if (orderBy === 'target_date') {
				if (!a.targetDate && !b.targetDate) return 0;
				if (!a.targetDate) return 1;
				if (!b.targetDate) return -1;
				return a.targetDate.localeCompare(b.targetDate);
			}
			return a.sortOrder - b.sortOrder;
		});
	}

	get groupedByState(): Array<{ state: ProjectStateItem; issues: HydratedIssue[] }> {
		const byState = new Map<string, HydratedIssue[]>();
		for (const st of this.states) byState.set(st.id, []);
		for (const issue of this.filteredIssues) {
			if (issue.stateId && byState.has(issue.stateId)) {
				byState.get(issue.stateId)!.push(issue);
			}
		}
		return this.states
			.map((state) => ({ state, issues: byState.get(state.id) ?? [] }))
			.filter((g) => this.displayFilters.showEmptyGroups || g.issues.length > 0);
	}

	get selectedIssue(): HydratedIssue | null {
		return this.selectedIssueId ? (this.issuesMap[this.selectedIssueId] ?? null) : null;
	}

	get selectedIssueIds(): string[] {
		return Object.keys(this.selectedIdsMap).filter((id) => this.selectedIdsMap[id]);
	}

	toggleSelect(issueId: string) {
		if (this.selectedIdsMap[issueId]) {
			delete this.selectedIdsMap[issueId];
		} else {
			this.selectedIdsMap[issueId] = true;
		}
	}

	clearSelection() {
		this.selectedIdsMap = {};
	}

	async runBulkAction(params: {
		action: 'updateState' | 'updatePriority' | 'archive' | 'delete';
		stateId?: string | null;
		priority?: Priority;
	}): Promise<boolean> {
		const issueIds = this.selectedIssueIds;
		if (issueIds.length === 0) return false;

		const res = await fetch(
			`/api/workspaces/${this.workspaceSlug}/projects/${this.projectId}/issues/bulk`,
			{
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({ ...params, issueIds })
			}
		);
		if (!res.ok) return false;

		for (const id of issueIds) {
			if (params.action === 'archive' || params.action === 'delete') {
				delete this.issuesMap[id];
				if (this.selectedIssueId === id) this.selectedIssueId = null;
			} else if (params.action === 'updateState' && this.issuesMap[id]) {
				this.issuesMap[id] = { ...this.issuesMap[id], stateId: params.stateId ?? null };
			} else if (params.action === 'updatePriority' && params.priority && this.issuesMap[id]) {
				this.issuesMap[id] = { ...this.issuesMap[id], priority: params.priority };
			}
		}
		this.clearSelection();
		return true;
	}

	connectRealtime(): () => void {
		if (typeof EventSource === 'undefined') return () => {};
		const es = new EventSource(
			`/api/workspaces/${this.workspaceSlug}/projects/${this.projectId}/events`
		);

		es.addEventListener('connected', () => {
			this.isLive = true;
		});

		es.addEventListener('message', (evt) => {
			try {
				const data = JSON.parse((evt as MessageEvent).data) as {
					type: string;
					issueId?: string;
					payload?: Record<string, unknown>;
				};
				if (data.type === 'issue.created' && data.payload && data.issueId) {
					const created = data.payload as unknown as HydratedIssue;
					this.issuesMap[created.id] = created;
					this.issuesIdentifierMap[`${this.projectIdentifier}-${created.sequenceId}`] = created.id;
				} else if (data.type === 'issue.updated' && data.issueId && data.payload) {
					const existing = this.issuesMap[data.issueId];
					if (existing) {
						this.issuesMap[data.issueId] = { ...existing, ...data.payload };
					}
				} else if (
					(data.type === 'issue.deleted' || data.type === 'issue.archived') &&
					data.issueId
				) {
					delete this.issuesMap[data.issueId];
					if (this.selectedIssueId === data.issueId) this.selectedIssueId = null;
				}
			} catch {
				// Ignore malformed event payloads
			}
		});

		es.onerror = () => {
			this.isLive = false;
		};

		return () => {
			this.isLive = false;
			es.close();
		};
	}

	setLayout(layout: LayoutMode) {
		this.displayFilters = { ...this.displayFilters, layout };
	}

	async createIssue(input: {
		name: string;
		stateId?: string | null;
		priority?: Priority;
		descriptionHtml?: string;
		parentId?: string | null;
		targetDate?: string | null;
	}): Promise<HydratedIssue | null> {
		const res = await fetch(
			`/api/workspaces/${this.workspaceSlug}/projects/${this.projectId}/issues`,
			{
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify(input)
			}
		);
		if (!res.ok) return null;
		const { issue } = (await res.json()) as { issue: HydratedIssue };
		this.issuesMap[issue.id] = issue;
		this.issuesIdentifierMap[`${this.projectIdentifier}-${issue.sequenceId}`] = issue.id;
		return issue;
	}

	async updateIssue(
		issueId: string,
		patch: Partial<
			Pick<
				HydratedIssue,
				| 'name'
				| 'descriptionHtml'
				| 'stateId'
				| 'priority'
				| 'startDate'
				| 'targetDate'
				| 'point'
				| 'sortOrder'
				| 'assigneeIds'
				| 'labelIds'
			>
		>
	): Promise<boolean> {
		const prev = this.issuesMap[issueId];
		if (!prev) return false;

		// Optimistic update
		this.issuesMap[issueId] = { ...prev, ...patch };

		const res = await fetch(
			`/api/workspaces/${this.workspaceSlug}/projects/${this.projectId}/issues/${issueId}`,
			{
				method: 'PATCH',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify(patch)
			}
		);
		if (!res.ok) {
			this.issuesMap[issueId] = prev;
			return false;
		}
		return true;
	}

	async moveIssueToState(issueId: string, targetStateId: string, targetIndex?: number) {
		const columnIssues = this.filteredIssues
			.filter((i) => i.stateId === targetStateId && i.id !== issueId)
			.sort((a, b) => a.sortOrder - b.sortOrder);

		const idx = targetIndex ?? columnIssues.length;
		const prevSort = idx > 0 ? columnIssues[idx - 1]?.sortOrder : null;
		const nextSort = idx < columnIssues.length ? columnIssues[idx]?.sortOrder : null;
		const nextSortOrder = computeInsertedSortOrder(prevSort, nextSort);

		return this.updateIssue(issueId, { stateId: targetStateId, sortOrder: nextSortOrder });
	}

	async deleteIssue(issueId: string): Promise<boolean> {
		const prev = this.issuesMap[issueId];
		if (!prev) return false;

		delete this.issuesMap[issueId];
		if (this.selectedIssueId === issueId) this.selectedIssueId = null;

		const res = await fetch(
			`/api/workspaces/${this.workspaceSlug}/projects/${this.projectId}/issues/${issueId}`,
			{ method: 'DELETE' }
		);
		if (!res.ok) {
			this.issuesMap[issueId] = prev;
			return false;
		}
		return true;
	}
}
