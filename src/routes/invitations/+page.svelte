<script lang="ts">
	import { goto, invalidateAll } from '$app/navigation';
	import { ROLE_LABELS, type RoleValue } from '#lib/constants/plane';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	async function respond(inviteId: string, accept: boolean, workspaceSlug: string) {
		const res = await fetch('/api/invitations/respond', {
			method: 'POST',
			headers: { 'Content-Type': 'application/json' },
			body: JSON.stringify({ inviteId, accept })
		});
		if (res.ok) {
			if (accept) {
				await goto(`/${workspaceSlug}`);
			} else {
				await invalidateAll();
			}
		}
	}
</script>

<svelte:head>
	<title>Invitations · PlaneKit</title>
</svelte:head>

<div class="flex min-h-screen items-center justify-center bg-zinc-950 p-6 text-zinc-100">
	<div class="w-full max-w-lg space-y-5 rounded-xl border border-zinc-800 bg-zinc-900/70 p-8 shadow-2xl">
		<div class="flex items-center justify-between">
			<div>
				<h1 class="text-lg font-semibold text-white">Workspace Invitations</h1>
				<p class="text-xs text-zinc-400">Pending invites for {data.user.email}</p>
			</div>
			<a href="/" class="text-xs text-blue-400 hover:text-blue-300">Home →</a>
		</div>

		<div class="space-y-3">
			{#each data.pendingInvites as inv (inv.id)}
				<div
					class="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-zinc-800 bg-zinc-950 p-4"
				>
					<div>
						<p class="text-sm font-semibold text-white">{inv.workspaceName}</p>
						<p class="text-xs text-zinc-400">
							Role: {ROLE_LABELS[inv.role as RoleValue] ?? 'Member'}
						</p>
					</div>
					<div class="flex gap-2">
						<button
							type="button"
							onclick={() => respond(inv.id, true, inv.workspaceSlug)}
							class="rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-blue-500"
						>
							Accept
						</button>
						<button
							type="button"
							onclick={() => respond(inv.id, false, inv.workspaceSlug)}
							class="rounded-lg border border-zinc-700 px-3 py-1.5 text-xs text-zinc-300 hover:bg-zinc-800"
						>
							Decline
						</button>
					</div>
				</div>
			{:else}
				<p class="py-6 text-center text-xs text-zinc-500">No pending workspace invitations.</p>
			{/each}
		</div>
	</div>
</div>
