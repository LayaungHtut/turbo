<script lang="ts">
	import type { ProjectIssuesStore } from '#lib/stores/issues.svelte';
	import PriorityBadge from './PriorityBadge.svelte';

	let { store }: { store: ProjectIssuesStore } = $props();

	const stateNameById = $derived(new Map(store.states.map((s) => [s.id, s])));
</script>

<div class="overflow-x-auto rounded-xl border border-zinc-800 bg-zinc-900/40">
	<table class="min-w-full divide-y divide-zinc-800 text-left text-sm">
		<thead class="bg-zinc-900/90 text-xs font-medium uppercase tracking-wider text-zinc-400">
			<tr>
				<th class="w-10 px-4 py-3"></th>
				<th class="px-4 py-3">Key</th>
				<th class="px-4 py-3">Title</th>
				<th class="px-4 py-3">State</th>
				<th class="px-4 py-3">Priority</th>
				<th class="px-4 py-3">Due Date</th>
				<th class="px-4 py-3">Points</th>
			</tr>
		</thead>
		<tbody class="divide-y divide-zinc-800/60">
			{#each store.filteredIssues as issue (issue.id)}
				{@const st = issue.stateId ? stateNameById.get(issue.stateId) : undefined}
				<tr
					onclick={() => (store.selectedIssueId = issue.id)}
					class="cursor-pointer transition hover:bg-zinc-800/40"
				>
					<td class="px-4 py-2.5" onclick={(e) => e.stopPropagation()}>
						<input
							type="checkbox"
							aria-label="Select {store.projectIdentifier}-{issue.sequenceId}"
							checked={Boolean(store.selectedIdsMap[issue.id])}
							onchange={() => store.toggleSelect(issue.id)}
							class="h-3.5 w-3.5 rounded border-zinc-700 bg-zinc-900 text-blue-600 focus:ring-blue-500"
						/>
					</td>
					<td class="whitespace-nowrap px-4 py-2.5 font-mono text-xs text-zinc-400">
						{store.projectIdentifier}-{issue.sequenceId}
					</td>
					<td class="max-w-md truncate px-4 py-2.5 font-medium text-zinc-100">{issue.name}</td>
					<td class="whitespace-nowrap px-4 py-2.5 text-xs text-zinc-300">
						{#if st}
							<span class="inline-flex items-center gap-1.5">
								<span class="h-2 w-2 rounded-full" style="background-color: {st.color}"></span>
								{st.name}
							</span>
						{:else}
							—
						{/if}
					</td>
					<td class="whitespace-nowrap px-4 py-2.5">
						<PriorityBadge priority={issue.priority} />
					</td>
					<td class="whitespace-nowrap px-4 py-2.5 text-xs text-zinc-400">
						{issue.targetDate ?? '—'}
					</td>
					<td class="whitespace-nowrap px-4 py-2.5 text-xs text-zinc-400">
						{issue.point ?? '—'}
					</td>
				</tr>
			{:else}
				<tr>
					<td colspan="7" class="px-4 py-8 text-center text-xs text-zinc-500">
						No work items match the current filters.
					</td>
				</tr>
			{/each}
		</tbody>
	</table>
</div>
