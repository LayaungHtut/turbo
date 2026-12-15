<script lang="ts">
	import { invalidateAll } from '$app/navigation';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	let name = $state('');
	let startDate = $state('');
	let endDate = $state('');
	let creating = $state(false);

	async function createCycle() {
		if (!name.trim()) return;
		creating = true;
		try {
			const res = await fetch(
				`/api/workspaces/${data.workspace.slug}/projects/${data.project.id}/cycles`,
				{
					method: 'POST',
					headers: { 'Content-Type': 'application/json' },
					body: JSON.stringify({
						name,
						startDate: startDate || null,
						endDate: endDate || null
					})
				}
			);
			if (res.ok) {
				name = '';
				startDate = '';
				endDate = '';
				await invalidateAll();
			}
		} finally {
			creating = false;
		}
	}
</script>

<svelte:head>
	<title>{data.project.name} · Cycles</title>
</svelte:head>

<div class="flex-1 overflow-y-auto p-6">
	<header class="mb-6 flex flex-wrap items-center justify-between gap-4">
		<div>
			<h1 class="text-lg font-semibold text-white">Cycles (Sprints)</h1>
			<p class="text-xs text-zinc-400">Time-boxed iterations for {data.project.name}</p>
		</div>

		<form
			onsubmit={(e) => {
				e.preventDefault();
				createCycle();
			}}
			class="flex flex-wrap items-center gap-2"
		>
			<input
				type="text"
				required
				bind:value={name}
				placeholder="Sprint 1"
				class="rounded-lg border border-zinc-800 bg-zinc-900 px-3 py-1.5 text-xs text-white"
			/>
			<input
				type="date"
				bind:value={startDate}
				class="rounded-lg border border-zinc-800 bg-zinc-900 px-2.5 py-1.5 text-xs text-zinc-200"
			/>
			<input
				type="date"
				bind:value={endDate}
				class="rounded-lg border border-zinc-800 bg-zinc-900 px-2.5 py-1.5 text-xs text-zinc-200"
			/>
			<button
				type="submit"
				disabled={creating}
				class="rounded-lg bg-blue-600 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-blue-500"
			>
				+ New Cycle
			</button>
		</form>
	</header>

	<div class="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
		{#each data.cycles as cycle (cycle.id)}
			{@const pct =
				cycle.totalIssues > 0 ? Math.round((cycle.completedIssues / cycle.totalIssues) * 100) : 0}
			<a
				href="/{data.workspace.slug}/projects/{data.project.id}/cycles/{cycle.id}"
				class="block rounded-xl border border-zinc-800 bg-zinc-900/50 p-5 transition hover:border-blue-500/50"
			>
				<div class="flex items-center justify-between">
					<h2 class="text-sm font-semibold text-white">{cycle.name}</h2>
					<span class="text-xs font-medium text-emerald-400">{pct}%</span>
				</div>
				<p class="mt-1 text-xs text-zinc-400">
					{cycle.startDate ? new Date(cycle.startDate).toLocaleDateString() : 'No start'} →
					{cycle.endDate ? new Date(cycle.endDate).toLocaleDateString() : 'No end'}
				</p>
				<div class="mt-4 h-1.5 w-full overflow-hidden rounded-full bg-zinc-800">
					<div class="h-full bg-emerald-500 transition-all" style="width: {pct}%"></div>
				</div>
				<p class="mt-2 text-[11px] text-zinc-400">
					{cycle.completedIssues} / {cycle.totalIssues} work items completed
				</p>
			</a>
		{:else}
			<p class="text-sm text-zinc-500">No cycles created yet.</p>
		{/each}
	</div>
</div>
