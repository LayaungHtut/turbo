<script lang="ts">
	import { invalidateAll } from '$app/navigation';
	import PriorityBadge from '#lib/components/PriorityBadge.svelte';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
	let displayName = $state('');
	let saved = $state(false);

	$effect(() => {
		displayName = data.user.displayName;
	});

	async function saveProfile() {
		if (!displayName.trim()) return;
		const res = await fetch('/api/profile', {
			method: 'PATCH',
			headers: { 'Content-Type': 'application/json' },
			body: JSON.stringify({ displayName })
		});
		if (res.ok) {
			saved = true;
			await invalidateAll();
			setTimeout(() => (saved = false), 2500);
		}
	}
</script>

<svelte:head>
	<title>{data.user.displayName} · My Work</title>
</svelte:head>

<div class="flex-1 space-y-6 overflow-y-auto p-8">
	<header class="flex flex-wrap items-center justify-between gap-4">
		<div>
			<h1 class="text-xl font-semibold text-white">My Work & Profile</h1>
			<p class="text-xs text-zinc-400">{data.user.email}</p>
		</div>
		<a
			href="/invitations"
			class="rounded-lg border border-zinc-800 bg-zinc-900 px-3 py-1.5 text-xs text-zinc-300 hover:bg-zinc-800"
		>
			Check Pending Invitations
		</a>
	</header>

	<form
		onsubmit={(e) => {
			e.preventDefault();
			saveProfile();
		}}
		class="flex flex-wrap items-center gap-3 rounded-xl border border-zinc-800 bg-zinc-900/40 p-4"
	>
		<label class="flex items-center gap-2 text-xs text-zinc-400">
			Display Name
			<input
				type="text"
				required
				bind:value={displayName}
				class="rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-1.5 text-xs text-white"
			/>
		</label>
		<button
			type="submit"
			class="rounded-lg bg-blue-600 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-blue-500"
		>
			Save
		</button>
		{#if saved}
			<span class="text-xs text-emerald-400">Saved</span>
		{/if}
	</form>

	<section class="space-y-2">
		<h2 class="text-xs font-semibold uppercase tracking-wider text-zinc-400">
			Created Work Items ({data.myIssues.length})
		</h2>
		<div class="divide-y divide-zinc-800/70 overflow-hidden rounded-xl border border-zinc-800 bg-zinc-900/40">
			{#each data.myIssues as item (item.id)}
				<a
					href="/{data.workspace.slug}/projects/{item.projectId}/issues?search={encodeURIComponent(
						`${item.projectIdentifier}-${item.sequenceId}`
					)}"
					class="flex items-center justify-between gap-4 px-5 py-3 hover:bg-zinc-800/40"
				>
					<div class="flex min-w-0 items-center gap-3">
						<span class="font-mono text-xs text-zinc-400">
							{item.projectIdentifier}-{item.sequenceId}
						</span>
						<span class="truncate text-sm font-medium text-zinc-100">{item.name}</span>
					</div>
					<div class="flex shrink-0 items-center gap-3">
						{#if item.targetDate}
							<span class="text-xs text-zinc-500">{item.targetDate}</span>
						{/if}
						<PriorityBadge priority={item.priority} />
					</div>
				</a>
			{:else}
				<p class="p-6 text-center text-xs text-zinc-500">No work items created yet.</p>
			{/each}
		</div>
	</section>
</div>
