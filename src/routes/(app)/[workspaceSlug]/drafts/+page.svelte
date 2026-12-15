<script lang="ts">
	import { invalidateAll } from '$app/navigation';
	import { PRIORITY_ORDER, type Priority } from '#lib/constants/plane';
	import PriorityBadge from '#lib/components/PriorityBadge.svelte';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	let title = $state('');
	let projectId = $state('');
	let priority = $state<Priority>('medium');

	$effect(() => {
		if (!projectId && data.projects[0]) projectId = data.projects[0].id;
	});

	async function saveDraft() {
		if (!title.trim() || !projectId) return;
		const res = await fetch(`/api/workspaces/${data.workspace.slug}/drafts`, {
			method: 'POST',
			headers: { 'Content-Type': 'application/json' },
			body: JSON.stringify({ projectId, name: title, priority })
		});
		if (res.ok) {
			title = '';
			await invalidateAll();
		}
	}

	async function publishDraft(id: string) {
		await fetch(`/api/workspaces/${data.workspace.slug}/drafts`, {
			method: 'PATCH',
			headers: { 'Content-Type': 'application/json' },
			body: JSON.stringify({ id, publish: true })
		});
		await invalidateAll();
	}

	async function deleteDraft(id: string) {
		await fetch(`/api/workspaces/${data.workspace.slug}/drafts`, {
			method: 'DELETE',
			headers: { 'Content-Type': 'application/json' },
			body: JSON.stringify({ id })
		});
		await invalidateAll();
	}
</script>

<svelte:head>
	<title>{data.workspace.name} · Drafts</title>
</svelte:head>

<div class="flex-1 overflow-y-auto p-8">
	<header class="mb-6">
		<h1 class="text-xl font-semibold text-white">Draft Work Items</h1>
		<p class="mt-1 text-xs text-zinc-400">
			Private scratchpad for rough work items—publish them to a project board when ready.
		</p>
	</header>

	{#if data.projects.length > 0}
		<form
			onsubmit={(e) => {
				e.preventDefault();
				saveDraft();
			}}
			class="mb-6 flex flex-wrap items-center gap-2 rounded-xl border border-zinc-800 bg-zinc-900/40 p-4"
		>
			<input
				type="text"
				required
				bind:value={title}
				placeholder="Draft a rough work item..."
				class="min-w-64 flex-1 rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2 text-xs text-white"
			/>
			<select
				bind:value={projectId}
				class="rounded-lg border border-zinc-800 bg-zinc-950 px-2.5 py-2 text-xs text-zinc-200"
			>
				{#each data.projects as p (p.id)}
					<option value={p.id}>{p.name}</option>
				{/each}
			</select>
			<select
				bind:value={priority}
				class="rounded-lg border border-zinc-800 bg-zinc-950 px-2.5 py-2 text-xs capitalize text-zinc-200"
			>
				{#each PRIORITY_ORDER as p (p)}
					<option value={p}>{p}</option>
				{/each}
			</select>
			<button
				type="submit"
				class="rounded-lg bg-blue-600 px-4 py-2 text-xs font-medium text-white hover:bg-blue-500"
			>
				Save Draft
			</button>
		</form>
	{/if}

	<div class="space-y-2.5">
		{#each data.drafts as draft (draft.id)}
			<div
				class="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-zinc-800 bg-zinc-900/50 px-5 py-4"
			>
				<div class="min-w-0">
					<div class="flex items-center gap-2">
						<span class="rounded bg-zinc-800 px-1.5 py-0.5 font-mono text-[11px] text-zinc-300">
							{draft.projectIdentifier}-{draft.sequenceId}
						</span>
						<span class="text-xs text-zinc-400">{draft.projectName}</span>
						<PriorityBadge priority={draft.priority} />
					</div>
					<p class="mt-1 text-sm font-medium text-white">{draft.name}</p>
				</div>
				<div class="flex items-center gap-2">
					<button
						type="button"
						onclick={() => publishDraft(draft.id)}
						class="rounded-lg bg-emerald-600/20 px-3 py-1.5 text-xs font-medium text-emerald-300 hover:bg-emerald-600/30"
					>
						Publish to Project
					</button>
					<button
						type="button"
						onclick={() => deleteDraft(draft.id)}
						class="rounded-lg px-2.5 py-1.5 text-xs text-zinc-500 hover:text-red-400"
					>
						Delete
					</button>
				</div>
			</div>
		{:else}
			<p class="text-sm text-zinc-500">No drafts saved.</p>
		{/each}
	</div>
</div>
