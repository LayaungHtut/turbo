<script lang="ts">
	import { invalidateAll } from '$app/navigation';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
	let onlyUnread = $state(false);

	let visible = $derived(
		onlyUnread ? data.notifications.filter((n) => !n.readAt) : data.notifications
	);

	async function markRead(id: string) {
		await fetch(`/api/workspaces/${data.workspace.slug}/notifications`, {
			method: 'PATCH',
			headers: { 'Content-Type': 'application/json' },
			body: JSON.stringify({ id })
		});
		await invalidateAll();
	}

	async function markAllRead() {
		await fetch(`/api/workspaces/${data.workspace.slug}/notifications`, {
			method: 'PATCH',
			headers: { 'Content-Type': 'application/json' },
			body: JSON.stringify({ markAllRead: true })
		});
		await invalidateAll();
	}
</script>

<svelte:head>
	<title>{data.workspace.name} · Notifications</title>
</svelte:head>

<div class="flex-1 overflow-y-auto p-8">
	<header class="mb-6 flex flex-wrap items-center justify-between gap-4">
		<div>
			<h1 class="text-xl font-semibold text-white">Notifications Inbox</h1>
			<p class="text-xs text-zinc-400">Mentions, assignments, and work item updates</p>
		</div>
		<div class="flex items-center gap-2">
			<button
				type="button"
				onclick={() => (onlyUnread = !onlyUnread)}
				class="rounded-lg border border-zinc-800 px-3 py-1.5 text-xs transition {onlyUnread
					? 'bg-blue-600/20 text-blue-300'
					: 'bg-zinc-900 text-zinc-300 hover:bg-zinc-800'}"
			>
				{onlyUnread ? 'Showing Unread' : 'Unread Only'}
			</button>
			<button
				type="button"
				onclick={markAllRead}
				class="rounded-lg bg-zinc-800 px-3 py-1.5 text-xs font-medium text-zinc-200 hover:bg-zinc-700"
			>
				Mark all read
			</button>
		</div>
	</header>

	<div class="space-y-2.5">
		{#each visible as n (n.id)}
			<div
				class="flex items-center justify-between gap-4 rounded-xl border px-5 py-4 {n.readAt
					? 'border-zinc-800/60 bg-zinc-900/30'
					: 'border-blue-500/30 bg-blue-500/5'}"
			>
				<div>
					<p class="text-sm font-medium text-white">{n.title}</p>
					{#if n.message}
						<p class="mt-0.5 text-xs text-zinc-400">{n.message}</p>
					{/if}
					<p class="mt-1 text-[11px] text-zinc-500">
						{n.triggeredByName ?? 'System'} · {new Date(n.createdAt).toLocaleString()}
					</p>
				</div>
				{#if !n.readAt}
					<button
						type="button"
						onclick={() => markRead(n.id)}
						class="shrink-0 rounded-md border border-zinc-700 px-2.5 py-1 text-xs text-zinc-300 hover:bg-zinc-800"
					>
						Mark read
					</button>
				{/if}
			</div>
		{:else}
			<p class="text-sm text-zinc-500">You’re all caught up.</p>
		{/each}
	</div>
</div>
