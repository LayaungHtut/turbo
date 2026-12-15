<script lang="ts">
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
</script>

<svelte:head>
	<title>{data.workspace.name} · PlaneKit</title>
</svelte:head>

<div class="flex-1 overflow-y-auto p-8">
	<header class="mb-8">
		<h1 class="text-2xl font-semibold text-white">Welcome back, {data.user.displayName}</h1>
		<p class="mt-1 text-sm text-zinc-400">
			Workspace <span class="font-medium text-zinc-200">{data.workspace.name}</span> ·
			{data.projects.length} active project{data.projects.length === 1 ? '' : 's'}
		</p>
	</header>

	<div class="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
		{#each data.projects as project (project.id)}
			<a
				href="/{data.workspace.slug}/projects/{project.id}/issues"
				class="group rounded-xl border border-zinc-800 bg-zinc-900/50 p-5 transition hover:border-blue-500/50 hover:bg-zinc-900"
			>
				<div class="flex items-center justify-between">
					<span class="text-xl">{project.emoji ?? '📁'}</span>
					<span class="rounded bg-zinc-800 px-2 py-0.5 font-mono text-xs text-zinc-300">
						{project.identifier}
					</span>
				</div>
				<h2 class="mt-3 text-base font-semibold text-white group-hover:text-blue-400">
					{project.name}
				</h2>
				<p class="mt-1 line-clamp-2 text-xs text-zinc-400">
					{project.description || 'Open work items, cycles, modules, intake, and pages.'}
				</p>
			</a>
		{/each}
	</div>
</div>
