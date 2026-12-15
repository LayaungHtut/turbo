<script lang="ts">
	import { enhance } from '$app/forms';
	import type { PageProps } from './$types';

	let { form }: PageProps = $props();
</script>

<svelte:head>
	<title>Create Workspace · PlaneKit</title>
</svelte:head>

<div class="flex min-h-screen items-center justify-center bg-zinc-950 px-4 text-zinc-100">
	<div class="w-full max-w-md rounded-xl border border-zinc-800 bg-zinc-900/80 p-8 shadow-2xl">
		<h1 class="text-xl font-semibold text-white">Create your workspace</h1>
		<p class="mt-1 text-xs text-zinc-400">
			We will also initialize a starter project with Plane’s default workflow states.
		</p>

		{#if form?.error}
			<div
				class="mt-4 rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-sm text-red-300"
			>
				{form.error}
			</div>
		{/if}

		<form method="POST" use:enhance class="mt-6 space-y-4">
			<div>
				<label for="name" class="mb-1 block text-xs font-medium text-zinc-300">
					Workspace name
				</label>
				<input
					id="name"
					name="name"
					type="text"
					required
					value={form?.name ?? ''}
					placeholder="Acme Corp"
					class="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-white placeholder-zinc-500 focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
				/>
			</div>
			<div>
				<label for="slug" class="mb-1 block text-xs font-medium text-zinc-300">
					URL slug (optional)
				</label>
				<input
					id="slug"
					name="slug"
					type="text"
					value={form?.slug ?? ''}
					placeholder="acme"
					class="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-white placeholder-zinc-500 focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
				/>
			</div>
			<button
				type="submit"
				class="w-full rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-blue-500"
			>
				Create workspace
			</button>
		</form>
	</div>
</div>
