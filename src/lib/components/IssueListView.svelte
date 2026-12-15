<script lang="ts">
	import type { ProjectIssuesStore } from '#lib/stores/issues.svelte';
	import PriorityBadge from './PriorityBadge.svelte';

	let { store }: { store: ProjectIssuesStore } = $props();
</script>

<div class="space-y-4">
	{#each store.groupedByState as group (group.state.id)}
		<div class="overflow-hidden rounded-xl border border-zinc-800 bg-zinc-900/40">
			<div class="flex items-center justify-between border-b border-zinc-800/80 px-4 py-2.5">
				<div class="flex items-center gap-2">
					<span
						class="h-2.5 w-2.5 rounded-full"
						style="background-color: {group.state.color}"
					></span>
					<span class="text-xs font-semibold text-zinc-200">{group.state.name}</span>
					<span class="rounded bg-zinc-800 px-1.5 py-0.5 text-[11px] text-zinc-400">
						{group.issues.length}
					</span>
				</div>
			</div>

			{#if group.issues.length === 0}
				<div class="px-4 py-3 text-xs text-zinc-500">No work items in {group.state.name}.</div>
			{:else}
				<div class="divide-y divide-zinc-800/60">
					{#each group.issues as issue (issue.id)}
						<div class="flex w-full items-center justify-between gap-4 px-4 py-2.5 transition hover:bg-zinc-800/50">
							<div class="flex min-w-0 flex-1 items-center gap-3">
								<input
									type="checkbox"
									aria-label="Select {store.projectIdentifier}-{issue.sequenceId}"
									checked={Boolean(store.selectedIdsMap[issue.id])}
									onchange={() => store.toggleSelect(issue.id)}
									class="h-3.5 w-3.5 rounded border-zinc-700 bg-zinc-900 text-blue-600 focus:ring-blue-500"
								/>
								<button
									type="button"
									onclick={() => (store.selectedIssueId = issue.id)}
									class="flex min-w-0 flex-1 items-center gap-3 text-left"
								>
									<span class="shrink-0 font-mono text-xs text-zinc-400">
										{store.projectIdentifier}-{issue.sequenceId}
									</span>
									<span class="truncate text-sm font-medium text-zinc-100">{issue.name}</span>
								</button>
							</div>
							<div class="flex shrink-0 items-center gap-3">
								{#if issue.targetDate}
									<span class="text-xs text-zinc-400">{issue.targetDate}</span>
								{/if}
								<PriorityBadge priority={issue.priority} />
							</div>
						</div>
					{/each}
				</div>
			{/if}
		</div>
	{/each}
</div>
