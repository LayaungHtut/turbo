<script lang="ts">
	import type { ProjectIssuesStore, ProjectStateItem } from '#lib/stores/issues.svelte';
	import PriorityBadge from './PriorityBadge.svelte';

	let { store }: { store: ProjectIssuesStore } = $props();

	let draggingIssueId = $state<string | null>(null);
	let dragOverStateId = $state<string | null>(null);
	let quickAddStateId = $state<string | null>(null);
	let quickAddTitle = $state('');

	function handleDragStart(issueId: string, e: DragEvent) {
		draggingIssueId = issueId;
		e.dataTransfer?.setData('text/plain', issueId);
		if (e.dataTransfer) e.dataTransfer.effectAllowed = 'move';
	}

	function handleDragOver(stateId: string, e: DragEvent) {
		e.preventDefault();
		dragOverStateId = stateId;
	}

	async function handleDrop(stateId: string, e: DragEvent) {
		e.preventDefault();
		const issueId = draggingIssueId || e.dataTransfer?.getData('text/plain');
		draggingIssueId = null;
		dragOverStateId = null;
		if (!issueId) return;
		await store.moveIssueToState(issueId, stateId);
	}

	async function submitQuickAdd(state: ProjectStateItem) {
		const title = quickAddTitle.trim();
		if (!title) return;
		quickAddTitle = '';
		await store.createIssue({ name: title, stateId: state.id });
		quickAddStateId = null;
	}
</script>

<div class="flex h-full gap-4 overflow-x-auto pb-4">
	{#each store.groupedByState as group (group.state.id)}
		<div
			role="region"
			aria-label={group.state.name}
			ondragover={(e) => handleDragOver(group.state.id, e)}
			ondragleave={() => {
				if (dragOverStateId === group.state.id) dragOverStateId = null;
			}}
			ondrop={(e) => handleDrop(group.state.id, e)}
			class="flex w-80 shrink-0 flex-col rounded-xl border transition-colors {dragOverStateId ===
			group.state.id
				? 'border-blue-500/60 bg-blue-500/5'
				: 'border-zinc-800/80 bg-zinc-900/50'}"
		>
			<div class="flex items-center justify-between border-b border-zinc-800/70 px-3.5 py-2.5">
				<div class="flex items-center gap-2">
					<span
						class="h-2.5 w-2.5 rounded-full"
						style="background-color: {group.state.color}"
					></span>
					<h3 class="text-xs font-semibold tracking-wide text-zinc-200">{group.state.name}</h3>
					<span class="rounded bg-zinc-800 px-1.5 py-0.5 text-[11px] text-zinc-400">
						{group.issues.length}
					</span>
				</div>
				<button
					type="button"
					onclick={() => {
						quickAddStateId = group.state.id;
						quickAddTitle = '';
					}}
					class="rounded p-1 text-zinc-400 hover:bg-zinc-800 hover:text-zinc-100"
					title="Add work item"
				>
					+
				</button>
			</div>

			<div class="flex flex-1 flex-col gap-2.5 overflow-y-auto p-3">
				{#each group.issues as issue (issue.id)}
					<div
						role="button"
						tabindex="0"
						draggable="true"
						ondragstart={(e) => handleDragStart(issue.id, e)}
						ondragend={() => {
							draggingIssueId = null;
							dragOverStateId = null;
						}}
						onclick={() => (store.selectedIssueId = issue.id)}
						onkeydown={(e) => {
							if (e.key === 'Enter' || e.key === ' ') {
								e.preventDefault();
								store.selectedIssueId = issue.id;
							}
						}}
						class="cursor-pointer rounded-lg border border-zinc-800 bg-zinc-950/90 p-3 text-left shadow-sm transition hover:border-zinc-600 {draggingIssueId ===
						issue.id
							? 'opacity-50'
							: ''}"
					>
						<div class="mb-1.5 flex items-center justify-between gap-2">
							<span class="font-mono text-[11px] font-medium text-zinc-400">
								{store.projectIdentifier}-{issue.sequenceId}
							</span>
							<PriorityBadge priority={issue.priority} />
						</div>
						<p class="line-clamp-2 text-sm font-medium text-zinc-100">{issue.name}</p>
						<div class="mt-3 flex flex-wrap items-center gap-2 text-[11px] text-zinc-400">
							{#if issue.targetDate}
								<span class="rounded bg-zinc-900 px-1.5 py-0.5">Due {issue.targetDate}</span>
							{/if}
							{#if issue.point !== null}
								<span class="rounded bg-zinc-900 px-1.5 py-0.5">{issue.point} pts</span>
							{/if}
							{#if issue.subIssueCount > 0}
								<span class="rounded bg-zinc-900 px-1.5 py-0.5">
									{issue.subIssueCount} sub
								</span>
							{/if}
						</div>
					</div>
				{/each}

				{#if quickAddStateId === group.state.id}
					<form
						onsubmit={(e) => {
							e.preventDefault();
							submitQuickAdd(group.state);
						}}
						class="rounded-lg border border-blue-500/50 bg-zinc-950 p-2.5"
					>
						<input
							type="text"
							bind:value={quickAddTitle}
							placeholder="Work item title..."
							class="w-full border-0 bg-transparent p-0 text-sm text-white placeholder-zinc-500 focus:ring-0"
						/>
						<div class="mt-2 flex justify-end gap-2">
							<button
								type="button"
								onclick={() => (quickAddStateId = null)}
								class="rounded px-2 py-1 text-xs text-zinc-400 hover:text-zinc-200"
							>
								Cancel
							</button>
							<button
								type="submit"
								class="rounded bg-blue-600 px-2.5 py-1 text-xs font-medium text-white hover:bg-blue-500"
							>
								Add
							</button>
						</div>
					</form>
				{/if}
			</div>
		</div>
	{/each}
</div>
