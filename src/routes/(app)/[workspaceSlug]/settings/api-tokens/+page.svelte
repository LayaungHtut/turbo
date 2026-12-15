<script lang="ts">
	import { invalidateAll } from '$app/navigation';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
	let label = $state('');
	let revealedToken = $state<string | null>(null);

	async function createToken() {
		if (!label.trim()) return;
		const res = await fetch(`/api/workspaces/${data.workspace.slug}/api-tokens`, {
			method: 'POST',
			headers: { 'Content-Type': 'application/json' },
			body: JSON.stringify({ label })
		});
		if (res.ok) {
			const body = (await res.json()) as { rawToken: string };
			revealedToken = body.rawToken;
			label = '';
			await invalidateAll();
		}
	}

	async function revokeToken(id: string) {
		await fetch(`/api/workspaces/${data.workspace.slug}/api-tokens`, {
			method: 'DELETE',
			headers: { 'Content-Type': 'application/json' },
			body: JSON.stringify({ id })
		});
		await invalidateAll();
	}
</script>

<svelte:head>
	<title>{data.workspace.name} · API Tokens</title>
</svelte:head>

<div class="flex-1 space-y-6 overflow-y-auto p-8">
	<header>
		<h1 class="text-xl font-semibold text-white">API Tokens (Public REST API v1)</h1>
		<p class="mt-1 text-xs text-zinc-400">
			Authenticate programmatic requests to <code class="text-zinc-300">/api/v1/workspaces/{data.workspace.slug}/...</code> using the <code class="text-zinc-300">X-API-Key</code> header.
		</p>
	</header>

	<form
		onsubmit={(e) => {
			e.preventDefault();
			createToken();
		}}
		class="flex flex-wrap items-center gap-2 rounded-xl border border-zinc-800 bg-zinc-900/40 p-4"
	>
		<input
			type="text"
			required
			bind:value={label}
			placeholder="CI/CD Automation Token"
			class="min-w-64 flex-1 rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2 text-xs text-white"
		/>
		<button
			type="submit"
			class="rounded-lg bg-blue-600 px-4 py-2 text-xs font-medium text-white hover:bg-blue-500"
		>
			Generate Token
		</button>
	</form>

	{#if revealedToken}
		<div class="rounded-xl border border-emerald-500/40 bg-emerald-500/10 p-4">
			<p class="text-xs font-semibold text-emerald-300">
				Copy this token now — it will not be shown again:
			</p>
			<code class="mt-2 block break-all rounded bg-zinc-950 p-2.5 font-mono text-xs text-emerald-200">
				{revealedToken}
			</code>
		</div>
	{/if}

	<div class="space-y-2">
		{#each data.tokens as tok (tok.id)}
			<div
				class="flex items-center justify-between rounded-xl border border-zinc-800 bg-zinc-900/50 px-5 py-3.5"
			>
				<div>
					<p class="text-sm font-medium text-white">{tok.label}</p>
					<p class="font-mono text-xs text-zinc-400">
						{tok.tokenPrefix}•••••••• · Created {new Date(tok.createdAt).toLocaleDateString()}
					</p>
				</div>
				<button
					type="button"
					onclick={() => revokeToken(tok.id)}
					class="text-xs text-red-400 hover:text-red-300"
				>
					Revoke
				</button>
			</div>
		{:else}
			<p class="text-xs text-zinc-500">No API tokens generated yet.</p>
		{/each}
	</div>
</div>
