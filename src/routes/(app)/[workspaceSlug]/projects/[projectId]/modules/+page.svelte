<script lang="ts">
	import { invalidateAll } from '$app/navigation';
	import type { ModuleStatus } from '#lib/constants/plane';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	let name = $state('');
	let status = $state<ModuleStatus>('planned');

	async function createModule() {
		if (!name.trim()) return;
		const res = await fetch(
			`/api/workspaces/${data.workspace.slug}/projects/${data.project.id}/modules`,
			{
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({ name, status })
			}
		);
		if (res.ok) {
			name = '';
			await invalidateAll();
		}
	}
</script>

<svelte:head>
	<title>{data.project.name} · Modules</title>
</svelte:head>

<div class="flex-1 overflow-y-auto p-6">
	<header class="mb-6 flex flex-wrap items-center justify-between gap-4">
		<div>
			<h1 class="text-lg font-semibold text-white">Modules (Epics)</h1>
			<p class="text-xs text-zinc-400">Group related work items into milestones</p>
		</div>

		<form
			onsubmit={(e) => {
				e.preventDefault();
				createModule();
			}}
			class="flex items-center gap-2"
		>
			<input
				type="text"
				required
				bind:value={name}
				placeholder="Authentication Overhaul"
				class="rounded-lg border border-zinc-800 bg-zinc-900 px-3 py-1.5 text-xs text-white"
			/>
			<select
				bind:value={status}
				class="rounded-lg border border-zinc-800 bg-zinc-900 px-2.5 py-1.5 text-xs capitalize text-zinc-200"
			>
				<option value="backlog">Backlog</option>
				<option value="planned">Planned</option>
				<option value="in-progress">In Progress</option>
				<option value="paused">Paused</option>
				<option value="completed">Completed</option>
			</select>
			<button
				type="submit"
				class="rounded-lg bg-blue-600 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-blue-500"
			>
				+ New Module
			</button>
		</form>
	</header>

	<div class="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
		{#each data.modules as mod (mod.id)}
			{@const pct =
				mod.totalIssues > 0 ? Math.round((mod.completedIssues / mod.totalIssues) * 100) : 0}
			<a
				href="/{data.workspace.slug}/projects/{data.project.id}/modules/{mod.id}"
				class="block rounded-xl border border-zinc-800 bg-zinc-900/50 p-5 transition hover:border-blue-500/50"
			>
				<div class="flex items-center justify-between gap-2">
					<h2 class="text-sm font-semibold text-white">{mod.name}</h2>
					<span
						class="rounded border border-zinc-700 bg-zinc-800 px-2 py-0.5 text-[11px] capitalize text-zinc-300"
					>
						{mod.status}
					</span>
				</div>
				<div class="mt-4 h-1.5 w-full overflow-hidden rounded-full bg-zinc-800">
					<div class="h-full bg-blue-500" style="width: {pct}%"></div>
				</div>
				<p class="mt-2 text-[11px] text-zinc-400">
					{mod.completedIssues} / {mod.totalIssues} completed
				</p>
			</a>
		{:else}
			<p class="text-sm text-zinc-500">No modules created yet.</p>
		{/each}
	</div>
</div>
