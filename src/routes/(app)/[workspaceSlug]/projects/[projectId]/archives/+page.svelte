<script lang="ts">
	import { invalidateAll } from '$app/navigation';
	import PriorityBadge from '#lib/components/PriorityBadge.svelte';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	async function restoreIssue(issueId: string) {
		await fetch(
			`/api/workspaces/${data.workspace.slug}/projects/${data.project.id}/issues/${issueId}/archive`,
			{ method: 'DELETE' }
		);
		await invalidateAll();
	}
</script>

<svelte:head>
	<title>{data.project.name} · Archives</title>
</svelte:head>

<div class="flex-1 overflow-y-auto p-6">
	<header class="mb-6">
		<h1 class="text-lg font-semibold text-white">Archived Work Items</h1>
		<p class="text-xs text-zinc-400">Restore archived items back to {data.project.name}</p>
	</header>

	<div class="divide-y divide-zinc-800/70 overflow-hidden rounded-xl border border-zinc-800 bg-zinc-900/40">
		{#each data.archivedIssues as item (item.id)}
			<div class="flex items-center justify-between gap-4 px-4 py-3">
				<div class="flex min-w-0 items-center gap-3">
					<span class="font-mono text-xs text-zinc-400">
						{data.project.identifier}-{item.sequenceId}
					</span>
					<span class="truncate text-sm font-medium text-zinc-200">{item.name}</span>
					<span class="text-[11px] text-zinc-500">Archived {item.archivedAt}</span>
				</div>
				<div class="flex items-center gap-3">
					<PriorityBadge priority={item.priority} />
					<button
						type="button"
						onclick={() => restoreIssue(item.id)}
						class="rounded-md border border-zinc-700 px-2.5 py-1 text-xs text-zinc-200 hover:bg-zinc-800"
					>
						Restore
					</button>
				</div>
			</div>
		{:else}
			<p class="p-6 text-center text-xs text-zinc-500">No archived work items.</p>
		{/each}
	</div>
</div>
