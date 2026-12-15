<script lang="ts">
	import { invalidateAll } from '$app/navigation';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	function buildViewHref(view: (typeof data.views)[number]) {
		const params = new URLSearchParams();
		if (view.displayFilters?.layout) params.set('layout', view.displayFilters.layout);
		if (view.filters?.priority?.[0]) params.set('priority', view.filters.priority[0]);
		if (view.filters?.search) params.set('search', view.filters.search);
		const qs = params.toString();
		return `/${data.workspace.slug}/projects/${data.project.id}/issues${qs ? `?${qs}` : ''}`;
	}

	async function deleteView(id: string) {
		await fetch(`/api/workspaces/${data.workspace.slug}/projects/${data.project.id}/views`, {
			method: 'DELETE',
			headers: { 'Content-Type': 'application/json' },
			body: JSON.stringify({ id })
		});
		await invalidateAll();
	}
</script>

<svelte:head>
	<title>{data.project.name} · Views</title>
</svelte:head>

<div class="flex-1 overflow-y-auto p-6">
	<header class="mb-6 flex items-center justify-between">
		<div>
			<h1 class="text-lg font-semibold text-white">Saved Views</h1>
			<p class="text-xs text-zinc-400">Reusable filtered boards and layouts for {data.project.name}</p>
		</div>
		<a
			href="/{data.workspace.slug}/projects/{data.project.id}/issues"
			class="rounded-lg bg-blue-600 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-blue-500"
		>
			Create from Work Items
		</a>
	</header>

	<div class="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
		{#each data.views as view (view.id)}
			<div
				class="flex flex-col justify-between rounded-xl border border-zinc-800 bg-zinc-900/50 p-5"
			>
				<div>
					<div class="flex items-center justify-between gap-2">
						<a
							href={buildViewHref(view)}
							class="text-sm font-semibold text-white hover:text-blue-400"
						>
							{view.name}
						</a>
						<span class="rounded bg-zinc-800 px-2 py-0.5 text-[11px] capitalize text-zinc-300">
							{view.displayFilters?.layout ?? 'kanban'}
						</span>
					</div>
					<p class="mt-2 text-xs text-zinc-400">
						{view.filters?.priority?.length ? `Priority: ${view.filters.priority.join(', ')}` : 'All priorities'}
						{view.filters?.search ? ` · Search: "${view.filters.search}"` : ''}
					</p>
				</div>
				<div class="mt-4 flex items-center justify-between border-t border-zinc-800/70 pt-3">
					<a href={buildViewHref(view)} class="text-xs font-medium text-blue-400 hover:text-blue-300">
						Open view →
					</a>
					<button
						type="button"
						onclick={() => deleteView(view.id)}
						class="text-xs text-zinc-500 hover:text-red-400"
					>
						Delete
					</button>
				</div>
			</div>
		{:else}
			<p class="text-sm text-zinc-500">
				No saved views yet. Filter Work Items and click “Save View”.
			</p>
		{/each}
	</div>
</div>
