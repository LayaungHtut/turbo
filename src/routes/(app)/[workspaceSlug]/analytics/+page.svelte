<script lang="ts">
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	let summary = $derived(data.analytics.summary);
	const stateGroupMeta = [
		{ key: 'backlog' as const, label: 'Backlog', color: 'bg-zinc-500' },
		{ key: 'unstarted' as const, label: 'Unstarted', color: 'bg-blue-500' },
		{ key: 'started' as const, label: 'In Progress', color: 'bg-amber-500' },
		{ key: 'completed' as const, label: 'Completed', color: 'bg-emerald-500' },
		{ key: 'cancelled' as const, label: 'Cancelled', color: 'bg-zinc-600' }
	];
</script>

<svelte:head>
	<title>{data.workspace.name} · Analytics</title>
</svelte:head>

<div class="flex-1 space-y-6 overflow-y-auto p-8">
	<header>
		<h1 class="text-xl font-semibold text-white">Workspace Analytics</h1>
		<p class="mt-1 text-xs text-zinc-400">
			Live delivery metrics across {data.analytics.projects.length} project{data.analytics.projects
				.length === 1
				? ''
				: 's'}
		</p>
	</header>

	<!-- KPI Cards -->
	<div class="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
		<div class="rounded-xl border border-zinc-800 bg-zinc-900/50 p-5">
			<p class="text-xs text-zinc-400">Total Work Items</p>
			<p class="mt-2 text-2xl font-bold text-white">{summary.totalIssues}</p>
		</div>
		<div class="rounded-xl border border-zinc-800 bg-zinc-900/50 p-5">
			<p class="text-xs text-zinc-400">Completion Rate</p>
			<p class="mt-2 text-2xl font-bold text-emerald-400">{summary.completionRate}%</p>
			<p class="mt-1 text-[11px] text-zinc-500">{summary.completedIssues} completed</p>
		</div>
		<div class="rounded-xl border border-zinc-800 bg-zinc-900/50 p-5">
			<p class="text-xs text-zinc-400">In Progress</p>
			<p class="mt-2 text-2xl font-bold text-amber-400">{summary.inProgressIssues}</p>
		</div>
		<div class="rounded-xl border border-zinc-800 bg-zinc-900/50 p-5">
			<p class="text-xs text-zinc-400">Overdue</p>
			<p class="mt-2 text-2xl font-bold text-red-400">{summary.overdueCount}</p>
		</div>
	</div>

	<div class="grid gap-6 lg:grid-cols-2">
		<!-- State Group Distribution -->
		<section class="rounded-xl border border-zinc-800 bg-zinc-900/40 p-5">
			<h2 class="text-sm font-semibold text-white">By Workflow State Group</h2>
			<div class="mt-4 space-y-3">
				{#each stateGroupMeta as group (group.key)}
					{@const count = data.analytics.byStateGroup[group.key]}
					{@const pct =
						summary.totalIssues > 0 ? Math.round((count / summary.totalIssues) * 100) : 0}
					<div>
						<div class="mb-1 flex justify-between text-xs">
							<span class="text-zinc-300">{group.label}</span>
							<span class="text-zinc-400">{count} ({pct}%)</span>
						</div>
						<div class="h-2 w-full overflow-hidden rounded-full bg-zinc-800">
							<div class="h-full {group.color}" style="width: {pct}%"></div>
						</div>
					</div>
				{/each}
			</div>
		</section>

		<!-- Priority Breakdown -->
		<section class="rounded-xl border border-zinc-800 bg-zinc-900/40 p-5">
			<h2 class="text-sm font-semibold text-white">By Priority</h2>
			<div class="mt-4 space-y-3">
				{#each data.analytics.byPriority as item (item.priority)}
					{@const pct =
						summary.totalIssues > 0 ? Math.round((item.count / summary.totalIssues) * 100) : 0}
					<div>
						<div class="mb-1 flex justify-between text-xs">
							<span class="capitalize text-zinc-300">{item.priority}</span>
							<span class="text-zinc-400">{item.count} ({pct}%)</span>
						</div>
						<div class="h-2 w-full overflow-hidden rounded-full bg-zinc-800">
							<div class="h-full bg-blue-500" style="width: {pct}%"></div>
						</div>
					</div>
				{/each}
			</div>
		</section>
	</div>

	<!-- Project Health -->
	<section class="overflow-hidden rounded-xl border border-zinc-800 bg-zinc-900/40">
		<div class="border-b border-zinc-800 px-5 py-3.5">
			<h2 class="text-sm font-semibold text-white">Project Health</h2>
		</div>
		<table class="min-w-full divide-y divide-zinc-800 text-left text-xs">
			<thead class="bg-zinc-900/80 text-zinc-400">
				<tr>
					<th class="px-5 py-2.5">Project</th>
					<th class="px-5 py-2.5">Total</th>
					<th class="px-5 py-2.5">In Progress</th>
					<th class="px-5 py-2.5">Completed</th>
					<th class="px-5 py-2.5">Progress</th>
				</tr>
			</thead>
			<tbody class="divide-y divide-zinc-800/60">
				{#each data.analytics.projects as proj (proj.id)}
					{@const pct = proj.total > 0 ? Math.round((proj.completed / proj.total) * 100) : 0}
					<tr class="hover:bg-zinc-800/30">
						<td class="px-5 py-3 font-medium text-white">
							<a
								href="/{data.workspace.slug}/projects/{proj.id}/issues"
								class="hover:text-blue-400"
							>
								{proj.emoji ?? '📁'} {proj.name}
								<span class="ml-1 font-mono text-zinc-500">{proj.identifier}</span>
							</a>
						</td>
						<td class="px-5 py-3 text-zinc-300">{proj.total}</td>
						<td class="px-5 py-3 text-amber-300">{proj.started}</td>
						<td class="px-5 py-3 text-emerald-300">{proj.completed}</td>
						<td class="px-5 py-3 text-zinc-300">{pct}%</td>
					</tr>
				{/each}
			</tbody>
		</table>
	</section>
</div>
