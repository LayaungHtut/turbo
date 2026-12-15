<script lang="ts">
	import { invalidateAll } from '$app/navigation';
	import { ROLE, ROLE_LABELS, type RoleValue } from '#lib/constants/plane';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
	let email = $state('');
	let role = $state<RoleValue>(ROLE.MEMBER);
	let msg = $state('');

	async function sendInvite() {
		if (!email.trim()) return;
		msg = '';
		const res = await fetch(`/api/workspaces/${data.workspace.slug}/invites`, {
			method: 'POST',
			headers: { 'Content-Type': 'application/json' },
			body: JSON.stringify({ email, role })
		});
		if (res.ok) {
			email = '';
			msg = 'Invitation created — teammate can accept it at /invitations.';
			await invalidateAll();
		} else {
			const e = await res.json().catch(() => ({}));
			msg = e.message ?? 'Could not create invitation';
		}
	}

	async function revokeInvite(id: string) {
		await fetch(`/api/workspaces/${data.workspace.slug}/invites`, {
			method: 'DELETE',
			headers: { 'Content-Type': 'application/json' },
			body: JSON.stringify({ id })
		});
		await invalidateAll();
	}
</script>

<svelte:head>
	<title>{data.workspace.name} · Members</title>
</svelte:head>

<div class="flex-1 space-y-6 overflow-y-auto p-8">
	<header>
		<h1 class="text-xl font-semibold text-white">Workspace Members & Invitations</h1>
		<p class="mt-1 text-xs text-zinc-400">
			{data.members.length} active member{data.members.length === 1 ? '' : 's'}
		</p>
	</header>

	{#if data.isAdmin}
		<form
			onsubmit={(e) => {
				e.preventDefault();
				sendInvite();
			}}
			class="flex flex-wrap items-center gap-2 rounded-xl border border-zinc-800 bg-zinc-900/40 p-4"
		>
			<input
				type="email"
				required
				bind:value={email}
				placeholder="teammate@company.com"
				class="min-w-64 flex-1 rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2 text-xs text-white"
			/>
			<select
				bind:value={role}
				class="rounded-lg border border-zinc-800 bg-zinc-950 px-2.5 py-2 text-xs text-zinc-200"
			>
				<option value={ROLE.ADMIN}>Admin</option>
				<option value={ROLE.MEMBER}>Member</option>
				<option value={ROLE.GUEST}>Guest</option>
			</select>
			<button
				type="submit"
				class="rounded-lg bg-blue-600 px-4 py-2 text-xs font-medium text-white hover:bg-blue-500"
			>
				Send Invite
			</button>
			{#if msg}
				<p class="w-full text-xs text-zinc-400">{msg}</p>
			{/if}
		</form>
	{/if}

	<section class="space-y-2">
		<h2 class="text-xs font-semibold uppercase tracking-wider text-zinc-400">Active Members</h2>
		<div class="divide-y divide-zinc-800/70 overflow-hidden rounded-xl border border-zinc-800 bg-zinc-900/40">
			{#each data.members as m (m.id)}
				<div class="flex items-center justify-between px-5 py-3 text-xs">
					<div>
						<p class="font-medium text-white">{m.user.displayName}</p>
						<p class="text-zinc-400">{m.user.email}</p>
					</div>
					<span class="rounded bg-zinc-800 px-2 py-0.5 text-[11px] text-zinc-300">
						{ROLE_LABELS[m.role as RoleValue] ?? 'Member'}
					</span>
				</div>
			{/each}
		</div>
	</section>

	{#if data.invites.length > 0}
		<section class="space-y-2">
			<h2 class="text-xs font-semibold uppercase tracking-wider text-zinc-400">Pending Invitations</h2>
			<div class="divide-y divide-zinc-800/70 overflow-hidden rounded-xl border border-zinc-800 bg-zinc-900/40">
				{#each data.invites as inv (inv.id)}
					<div class="flex items-center justify-between px-5 py-3 text-xs">
						<div>
							<p class="font-medium text-white">{inv.email}</p>
							<p class="text-zinc-500">
								Role: {ROLE_LABELS[inv.role as RoleValue] ?? 'Member'}
							</p>
						</div>
						<button
							type="button"
							onclick={() => revokeInvite(inv.id)}
							class="text-red-400 hover:text-red-300"
						>
							Revoke
						</button>
					</div>
				{/each}
			</div>
		</section>
	{/if}
</div>
