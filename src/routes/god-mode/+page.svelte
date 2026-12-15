<script lang="ts">
	import { invalidateAll } from '$app/navigation';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	async function toggleUser(userId: string, patch: { isActive?: boolean; isSuperuser?: boolean }) {
		const res = await fetch('/api/god-mode', {
			method: 'PATCH',
			headers: { 'Content-Type': 'application/json' },
			body: JSON.stringify({ userId, ...patch })
		});
		if (res.ok) await invalidateAll();
	}
</script>

<svelte:head>
	<title>God Mode · Instance Admin</title>
</svelte:head>

<div class="min-h-screen bg-zinc-950 p-8 text-zinc-100">
	<div class="mx-auto max-w-6xl space-y-8">
		<header class="flex items-center justify-between border-b border-zinc-800 pb-5">
			<div>
				<h1 class="text-2xl font-bold text-white">God Mode · Instance Administration</h1>
				<p class="mt-1 text-xs text-zinc-400">Global telemetry, workspaces, and user governance</p>
			</div>
			<a
				href="/"
				class="rounded-lg border border-zinc-700 bg-zinc-900 px-3.5 py-1.5 text-xs font-medium text-zinc-200 hover:bg-zinc-800"
			>
				Back to App
			</a>
		</header>

		<div class="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
			{#each [
				{ label: 'Users', value: data.stats.users },
				{ label: 'Workspaces', value: data.stats.workspaces },
				{ label: 'Projects', value: data.stats.projects },
				{ label: 'Work Items', value: data.stats.issues },
				{ label: 'Active Sessions', value: data.stats.activeSessions }
			] as stat (stat.label)}
				<div class="rounded-xl border border-zinc-800 bg-zinc-900/50 p-5">
					<p class="text-xs text-zinc-400">{stat.label}</p>
					<p class="mt-2 text-2xl font-bold text-white">{stat.value}</p>
				</div>
			{/each}
		</div>

		<section class="overflow-hidden rounded-xl border border-zinc-800 bg-zinc-900/40">
			<div class="border-b border-zinc-800 px-5 py-3.5">
				<h2 class="text-sm font-semibold text-white">Users</h2>
			</div>
			<table class="min-w-full divide-y divide-zinc-800 text-left text-xs">
				<thead class="bg-zinc-900/80 text-zinc-400">
					<tr>
						<th class="px-5 py-2.5">User</th>
						<th class="px-5 py-2.5">Status</th>
						<th class="px-5 py-2.5">Role</th>
						<th class="px-5 py-2.5">Actions</th>
					</tr>
				</thead>
				<tbody class="divide-y divide-zinc-800/60">
					{#each data.users as u (u.id)}
						<tr>
							<td class="px-5 py-3">
								<p class="font-medium text-white">{u.displayName}</p>
								<p class="text-zinc-500">{u.email}</p>
							</td>
							<td class="px-5 py-3">
								<span
									class="rounded px-2 py-0.5 text-[11px] {u.isActive
										? 'bg-emerald-500/15 text-emerald-300'
										: 'bg-red-500/15 text-red-300'}"
								>
									{u.isActive ? 'Active' : 'Suspended'}
								</span>
							</td>
							<td class="px-5 py-3 text-zinc-300">
								{u.isSuperuser ? 'Superuser' : 'Standard'}
							</td>
							<td class="px-5 py-3">
								{#if u.id !== data.currentUserId}
									<div class="flex gap-2">
										<button
											type="button"
											onclick={() => toggleUser(u.id, { isActive: !u.isActive })}
											class="rounded border border-zinc-700 px-2 py-1 text-[11px] text-zinc-300 hover:bg-zinc-800"
										>
											{u.isActive ? 'Suspend' : 'Activate'}
										</button>
										<button
											type="button"
											onclick={() => toggleUser(u.id, { isSuperuser: !u.isSuperuser })}
											class="rounded border border-zinc-700 px-2 py-1 text-[11px] text-zinc-300 hover:bg-zinc-800"
										>
											{u.isSuperuser ? 'Revoke Admin' : 'Make Admin'}
										</button>
									</div>
								{:else}
									<span class="text-zinc-500">Current session</span>
								{/if}
							</td>
						</tr>
					{/each}
				</tbody>
			</table>
		</section>

		<section class="overflow-hidden rounded-xl border border-zinc-800 bg-zinc-900/40">
			<div class="border-b border-zinc-800 px-5 py-3.5">
				<h2 class="text-sm font-semibold text-white">Workspaces</h2>
			</div>
			<div class="divide-y divide-zinc-800/60">
				{#each data.workspaces as ws (ws.id)}
					<div class="flex items-center justify-between px-5 py-3 text-xs">
						<div>
							<p class="font-medium text-white">{ws.name}</p>
							<p class="font-mono text-zinc-500">/{ws.slug}</p>
						</div>
						<a href="/{ws.slug}" class="text-blue-400 hover:text-blue-300">Open →</a>
					</div>
				{/each}
			</div>
		</section>
	</div>
</div>
