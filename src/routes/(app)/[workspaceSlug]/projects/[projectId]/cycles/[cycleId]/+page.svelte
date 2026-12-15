<script lang="ts">
	import { invalidateAll } from '$app/navigation';
	import BurndownChart from '#lib/components/BurndownChart.svelte';
	import PriorityBadge from '#lib/components/PriorityBadge.svelte';
	import { computeCycleBurndown } from '#lib/utils/burndown';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
	let selectedIssueId = $state('');

	let burndownPoints = $derived(
		computeCycleBurndown({
			startDate: data.cycle.startDate,
			endDate: data.cycle.endDate,
			issues: data.assignedIssues
		})
	);

	async function addIssue() {
		if (!selectedIssueId) return;
		const res = await fetch(
			`/api/workspaces/${data.workspace.slug}/projects/${data.project.id}/cycles/${data.cycle.id}/issues`,
			{
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({ issueId: selectedIssueId })
			}
		);
		if (res.ok) {
			selectedIssueId = '';
			await invalidateAll();
		}
	}

	async function removeIssue(issueId: string) {
		await fetch(
			`/api/workspaces/${data.workspace.slug}/projects/${data.project.id}/cycles/${data.cycle.id}/issues`,
			{
				method: 'DELETE',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({ issueId })
			}
		);
		await invalidateAll();
	}
</script>

<svelte:head>
	<title>{data.cycle.name} · Cycle</title>
</svelte:head>

<div class="flex-1 overflow-y-auto p-6">
	<div class="mb-4">
		<a
			href="/{data.workspace.slug}/projects/{data.project.id}/cycles"
			class="text-xs text-zinc-400 hover:text-zinc-200"
		>
			← All Cycles
		</a>
	</div>

	<header class="mb-6 flex flex-wrap items-center justify-between gap-4">
		<div>
			<h1 class="text-lg font-semibold text-white">{data.cycle.name}</h1>
			<p class="text-xs text-zinc-400">
				{data.assignedIssues.length} work item{data.assignedIssues.length === 1 ? '' : 's'} in this sprint
			</p>
		</div>

		{#if data.availableIssues.length > 0}
			<form
				onsubmit={(e) => {
					e.preventDefault();
					addIssue();
				}}
				class="flex items-center gap-2"
			>
				<select
					bind:value={selectedIssueId}
					class="rounded-lg border border-zinc-800 bg-zinc-900 px-3 py-1.5 text-xs text-zinc-200"
				>
					<option value="">Add existing work item...</option>
					{#each data.availableIssues as item (item.id)}
						<option value={item.id}>
							{data.project.identifier}-{item.sequenceId}: {item.name}
						</option>
					{/each}
				</select>
				<button
					type="submit"
					class="rounded-lg bg-blue-600 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-blue-500"
				>
					Add to Cycle
				</button>
			</form>
		{/if}
	</header>

	{#if burndownPoints.length >= 2}
		<div class="mb-6">
			<BurndownChart points={burndownPoints} />
		</div>
	{/if}

	<div class="divide-y divide-zinc-800/70 overflow-hidden rounded-xl border border-zinc-800 bg-zinc-900/40">
		{#each data.assignedIssues as issue (issue.id)}
			<div class="flex items-center justify-between gap-4 px-4 py-3">
				<div class="flex min-w-0 items-center gap-3">
					<span class="font-mono text-xs text-zinc-400">
						{data.project.identifier}-{issue.sequenceId}
					</span>
					<span class="truncate text-sm font-medium text-zinc-100">{issue.name}</span>
				</div>
				<div class="flex items-center gap-3">
					<PriorityBadge priority={issue.priority} />
					<button
						type="button"
						onclick={() => removeIssue(issue.id)}
						class="text-xs text-zinc-500 hover:text-red-400"
					>
						Remove
					</button>
				</div>
			</div>
		{:else}
			<p class="p-6 text-center text-xs text-zinc-500">
				No work items assigned to this cycle yet.
			</p>
		{/each}
	</div>
</div>
