<script lang="ts">
	import { page } from '$app/state';
	import { PRIORITY_ORDER, type LayoutMode, type Priority } from '#lib/constants/plane';
	import BulkActionBar from '#lib/components/BulkActionBar.svelte';
	import IssueCalendarView from '#lib/components/IssueCalendarView.svelte';
	import IssueDetailDrawer from '#lib/components/IssueDetailDrawer.svelte';
	import IssueGanttView from '#lib/components/IssueGanttView.svelte';
	import IssueListView from '#lib/components/IssueListView.svelte';
	import IssueTableView from '#lib/components/IssueTableView.svelte';
	import KanbanBoard from '#lib/components/KanbanBoard.svelte';
	import KeyboardShortcutsModal from '#lib/components/KeyboardShortcutsModal.svelte';
	import { ProjectIssuesStore } from '#lib/stores/issues.svelte';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	let store = $derived.by(() => {
		const instance = new ProjectIssuesStore({
			workspaceSlug: data.workspace.slug,
			projectId: data.project.id,
			projectIdentifier: data.project.identifier,
			initialIssues: data.issues,
			states: data.states,
			labels: data.labels
		});

		const urlLayout = page.url.searchParams.get('layout') as LayoutMode | null;
		const urlPriority = page.url.searchParams.get('priority') as Priority | null;
		const urlSearch = page.url.searchParams.get('search');
		if (urlLayout && ['kanban', 'list', 'spreadsheet', 'calendar', 'gantt'].includes(urlLayout)) {
			instance.setLayout(urlLayout);
		}
		if (urlPriority && PRIORITY_ORDER.includes(urlPriority)) {
			instance.filters = { ...instance.filters, priority: [urlPriority] };
		}
		if (urlSearch) {
			instance.filters = { ...instance.filters, search: urlSearch };
		}
		return instance;
	});

	let showCreateModal = $state(false);
	let newTitle = $state('');
	let newPriority = $state<Priority>('medium');
	let newStateId = $state('');

	let showSaveViewModal = $state(false);
	let showShortcutsModal = $state(false);
	let viewName = $state('');
	let savedBanner = $state('');

	$effect(() => {
		return store.connectRealtime();
	});

	function handleShortcut(e: KeyboardEvent) {
		const target = e.target as HTMLElement | null;
		const isTyping =
			target?.tagName === 'INPUT' ||
			target?.tagName === 'TEXTAREA' ||
			target?.tagName === 'SELECT' ||
			target?.isContentEditable;
		if (isTyping || e.metaKey || e.ctrlKey || e.altKey) return;

		if (e.key === 'c' || e.key === 'C') {
			e.preventDefault();
			newStateId = store.states[0]?.id ?? '';
			showCreateModal = true;
		} else if (e.key === '?') {
			e.preventDefault();
			showShortcutsModal = !showShortcutsModal;
		} else if (e.key === 'Escape') {
			if (showCreateModal) showCreateModal = false;
			else if (showSaveViewModal) showSaveViewModal = false;
			else if (showShortcutsModal) showShortcutsModal = false;
			else if (store.selectedIssueId) store.selectedIssueId = null;
			else store.clearSelection();
		} else if (e.key === '1') {
			store.setLayout('kanban');
		} else if (e.key === '2') {
			store.setLayout('list');
		} else if (e.key === '3') {
			store.setLayout('spreadsheet');
		} else if (e.key === '4') {
			store.setLayout('calendar');
		} else if (e.key === '5') {
			store.setLayout('gantt');
		}
	}

	async function handleCreate() {
		if (!newTitle.trim()) return;
		await store.createIssue({
			name: newTitle.trim(),
			priority: newPriority,
			stateId: newStateId || store.states[0]?.id || null
		});
		newTitle = '';
		showCreateModal = false;
	}

	async function handleSaveView() {
		if (!viewName.trim()) return;
		const res = await fetch(
			`/api/workspaces/${data.workspace.slug}/projects/${data.project.id}/views`,
			{
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({
					name: viewName.trim(),
					filters: store.filters,
					displayFilters: store.displayFilters
				})
			}
		);
		if (res.ok) {
			savedBanner = `Saved view "${viewName.trim()}"`;
			viewName = '';
			showSaveViewModal = false;
			setTimeout(() => (savedBanner = ''), 3000);
		}
	}

	const layouts: Array<{ id: LayoutMode; label: string }> = [
		{ id: 'kanban', label: 'Kanban' },
		{ id: 'list', label: 'List' },
		{ id: 'spreadsheet', label: 'Table' },
		{ id: 'calendar', label: 'Calendar' },
		{ id: 'gantt', label: 'Gantt' }
	];
</script>

<svelte:head>
	<title>{data.project.name} · Work Items</title>
</svelte:head>

<svelte:window onkeydown={handleShortcut} />

<div class="flex h-full flex-col">
	<!-- Top Toolbar -->
	<header
		class="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-800/80 px-6 py-3.5"
	>
		<div class="flex items-center gap-3">
			<span class="text-lg">{data.project.emoji ?? '📁'}</span>
			<div>
				<h1 class="flex items-center gap-2 text-sm font-semibold text-white">
					{data.project.name}
					{#if store.isLive}
						<span
							class="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-medium text-emerald-300"
							title="Connected to live SSE stream"
						>
							<span class="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-400"></span>
							Live
						</span>
					{/if}
				</h1>
				<p class="text-[11px] text-zinc-400">
					{store.filteredIssues.length} work item{store.filteredIssues.length === 1 ? '' : 's'}
					{#if savedBanner}
						<span class="ml-2 text-emerald-400">· {savedBanner}</span>
					{/if}
				</p>
			</div>
		</div>

		<div class="flex flex-wrap items-center gap-2">
			<input
				type="search"
				placeholder="Search key or title..."
				value={store.filters.search ?? ''}
				oninput={(e) => (store.filters = { ...store.filters, search: e.currentTarget.value })}
				class="w-44 rounded-lg border border-zinc-800 bg-zinc-900 px-3 py-1.5 text-xs text-white placeholder-zinc-500 focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
			/>

			<select
				aria-label="Filter by priority"
				value={store.filters.priority?.[0] ?? ''}
				onchange={(e) => {
					const val = e.currentTarget.value as Priority | '';
					store.filters = { ...store.filters, priority: val ? [val] : undefined };
				}}
				class="rounded-lg border border-zinc-800 bg-zinc-900 px-2.5 py-1.5 text-xs capitalize text-zinc-200"
			>
				<option value="">All priorities</option>
				{#each PRIORITY_ORDER as p (p)}
					<option value={p}>{p}</option>
				{/each}
			</select>

			<div class="flex rounded-lg border border-zinc-800 bg-zinc-900 p-0.5">
				{#each layouts as l (l.id)}
					<button
						type="button"
						onclick={() => store.setLayout(l.id)}
						class="rounded-md px-2.5 py-1 text-xs font-medium transition {store.displayFilters
							.layout === l.id
							? 'bg-zinc-800 text-white'
							: 'text-zinc-400 hover:text-zinc-200'}"
					>
						{l.label}
					</button>
				{/each}
			</div>

			<a
				href="/api/workspaces/{data.workspace.slug}/projects/{data.project.id}/export"
				download
				class="rounded-lg border border-zinc-800 bg-zinc-900 px-3 py-1.5 text-xs font-medium text-zinc-300 transition hover:bg-zinc-800"
			>
				Export CSV
			</a>

			<button
				type="button"
				onclick={() => (showSaveViewModal = true)}
				class="rounded-lg border border-zinc-800 bg-zinc-900 px-3 py-1.5 text-xs font-medium text-zinc-300 transition hover:bg-zinc-800"
			>
				Save View
			</button>

			<button
				type="button"
				onclick={() => {
					newStateId = store.states[0]?.id ?? '';
					showCreateModal = true;
				}}
				class="rounded-lg bg-blue-600 px-3.5 py-1.5 text-xs font-medium text-white transition hover:bg-blue-500"
			>
				+ Add Work Item
			</button>
		</div>
	</header>

	<!-- Multi-Layout Canvas -->
	<div class="min-h-0 flex-1 overflow-auto p-6">
		{#if store.displayFilters.layout === 'kanban'}
			<KanbanBoard {store} />
		{:else if store.displayFilters.layout === 'list'}
			<IssueListView {store} />
		{:else if store.displayFilters.layout === 'calendar'}
			<IssueCalendarView {store} />
		{:else if store.displayFilters.layout === 'gantt'}
			<IssueGanttView {store} />
		{:else}
			<IssueTableView {store} />
		{/if}
	</div>
</div>

<IssueDetailDrawer {store} />
<BulkActionBar {store} />
<KeyboardShortcutsModal bind:open={showShortcutsModal} />

{#if showCreateModal}
	<div class="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs">
		<div class="w-full max-w-lg rounded-xl border border-zinc-800 bg-zinc-900 p-6 shadow-2xl">
			<h2 class="text-base font-semibold text-white">New Work Item</h2>
			<form
				onsubmit={(e) => {
					e.preventDefault();
					handleCreate();
				}}
				class="mt-4 space-y-4"
			>
				<input
					type="text"
					required
					bind:value={newTitle}
					placeholder="Short, action-oriented title..."
					class="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-white placeholder-zinc-500"
				/>
				<div class="grid grid-cols-2 gap-3">
					<select
						bind:value={newStateId}
						class="rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-xs text-zinc-100"
					>
						{#each store.states as st (st.id)}
							<option value={st.id}>{st.name}</option>
						{/each}
					</select>
					<select
						bind:value={newPriority}
						class="rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-xs capitalize text-zinc-100"
					>
						{#each PRIORITY_ORDER as p (p)}
							<option value={p}>{p}</option>
						{/each}
					</select>
				</div>
				<div class="flex justify-end gap-2">
					<button
						type="button"
						onclick={() => (showCreateModal = false)}
						class="rounded-lg px-3 py-1.5 text-xs text-zinc-400 hover:text-white"
					>
						Cancel
					</button>
					<button
						type="submit"
						class="rounded-lg bg-blue-600 px-4 py-1.5 text-xs font-medium text-white hover:bg-blue-500"
					>
						Create
					</button>
				</div>
			</form>
		</div>
	</div>
{/if}

{#if showSaveViewModal}
	<div class="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs">
		<div class="w-full max-w-md rounded-xl border border-zinc-800 bg-zinc-900 p-6 shadow-2xl">
			<h2 class="text-base font-semibold text-white">Save Current View</h2>
			<p class="mt-1 text-xs text-zinc-400">
				Saves the active layout ({store.displayFilters.layout}) and filters for quick reuse.
			</p>
			<form
				onsubmit={(e) => {
					e.preventDefault();
					handleSaveView();
				}}
				class="mt-4 space-y-4"
			>
				<input
					type="text"
					required
					bind:value={viewName}
					placeholder="e.g. High Priority Roadmap"
					class="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-white placeholder-zinc-500"
				/>
				<div class="flex justify-end gap-2">
					<button
						type="button"
						onclick={() => (showSaveViewModal = false)}
						class="rounded-lg px-3 py-1.5 text-xs text-zinc-400 hover:text-white"
					>
						Cancel
					</button>
					<button
						type="submit"
						class="rounded-lg bg-blue-600 px-4 py-1.5 text-xs font-medium text-white hover:bg-blue-500"
					>
						Save View
					</button>
				</div>
			</form>
		</div>
	</div>
{/if}
