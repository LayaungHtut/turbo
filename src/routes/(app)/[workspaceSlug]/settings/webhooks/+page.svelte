<script lang="ts">
	import { invalidateAll } from '$app/navigation';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
	let url = $state('');
	let errMsg = $state('');

	async function addWebhook() {
		if (!url.trim()) return;
		errMsg = '';
		const res = await fetch(`/api/workspaces/${data.workspace.slug}/webhooks`, {
			method: 'POST',
			headers: { 'Content-Type': 'application/json' },
			body: JSON.stringify({ url })
		});
		if (res.ok) {
			url = '';
			await invalidateAll();
		} else {
			const e = await res.json().catch(() => ({}));
			errMsg = e.message ?? 'Could not create webhook';
		}
	}

	async function deleteWebhook(id: string) {
		await fetch(`/api/workspaces/${data.workspace.slug}/webhooks`, {
			method: 'DELETE',
			headers: { 'Content-Type': 'application/json' },
			body: JSON.stringify({ id })
		});
		await invalidateAll();
	}
</script>

<svelte:head>
	<title>{data.workspace.name} · Webhooks</title>
</svelte:head>

<div class="flex-1 space-y-6 overflow-y-auto p-8">
	<header>
		<h1 class="text-xl font-semibold text-white">Workspace Webhooks</h1>
		<p class="mt-1 text-xs text-zinc-400">
			Deliver HMAC-SHA256 signed events (<code class="text-zinc-300">X-Plane-Signature-256</code>) to external endpoints. Private/loopback IPs are blocked.
		</p>
	</header>

	<form
		onsubmit={(e) => {
			e.preventDefault();
			addWebhook();
		}}
		class="flex flex-wrap items-center gap-2 rounded-xl border border-zinc-800 bg-zinc-900/40 p-4"
	>
		<input
			type="url"
			required
			bind:value={url}
			placeholder="https://example.com/webhooks/plane"
			class="min-w-72 flex-1 rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2 text-xs text-white"
		/>
		<button
			type="submit"
			class="rounded-lg bg-blue-600 px-4 py-2 text-xs font-medium text-white hover:bg-blue-500"
		>
			+ Add Webhook
		</button>
		{#if errMsg}
			<p class="w-full text-xs text-red-400">{errMsg}</p>
		{/if}
	</form>

	<section class="space-y-2.5">
		<h2 class="text-xs font-semibold uppercase tracking-wider text-zinc-400">Configured Endpoints</h2>
		{#each data.webhooks as hook (hook.id)}
			<div
				class="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-zinc-800 bg-zinc-900/50 px-5 py-4"
			>
				<div class="min-w-0">
					<p class="truncate font-mono text-xs font-medium text-white">{hook.url}</p>
					<p class="mt-1 font-mono text-[11px] text-zinc-500">Secret: {hook.secretKey}</p>
				</div>
				<button
					type="button"
					onclick={() => deleteWebhook(hook.id)}
					class="text-xs text-red-400 hover:text-red-300"
				>
					Delete
				</button>
			</div>
		{:else}
			<p class="text-xs text-zinc-500">No webhooks configured yet.</p>
		{/each}
	</section>

	{#if data.logs.length > 0}
		<section class="space-y-2">
			<h2 class="text-xs font-semibold uppercase tracking-wider text-zinc-400">Recent Deliveries</h2>
			<div class="overflow-hidden rounded-xl border border-zinc-800 bg-zinc-900/40">
				<table class="min-w-full divide-y divide-zinc-800 text-left text-xs">
					<thead class="bg-zinc-900/80 text-zinc-400">
						<tr>
							<th class="px-4 py-2">Event</th>
							<th class="px-4 py-2">Status</th>
							<th class="px-4 py-2">Time</th>
						</tr>
					</thead>
					<tbody class="divide-y divide-zinc-800/60">
						{#each data.logs as log (log.id)}
							<tr>
								<td class="px-4 py-2 font-mono text-zinc-200">{log.eventType}</td>
								<td class="px-4 py-2 text-zinc-300">{log.responseStatus}</td>
								<td class="px-4 py-2 text-zinc-500">{new Date(log.createdAt).toLocaleString()}</td>
							</tr>
						{/each}
					</tbody>
				</table>
			</div>
		</section>
	{/if}
</div>
