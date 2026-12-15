<script lang="ts">
	import { enhance } from '$app/forms';
	import type { PageProps } from './$types';

	let { form }: PageProps = $props();
</script>

<svelte:head>
	<title>Create account · PlaneKit</title>
</svelte:head>

<div class="flex min-h-screen items-center justify-center bg-zinc-950 px-4 text-zinc-100">
	<div class="w-full max-w-md rounded-xl border border-zinc-800 bg-zinc-900/80 p-8 shadow-2xl">
		<div class="mb-6 flex items-center gap-3">
			<div
				class="flex h-9 w-9 items-center justify-center rounded-lg bg-blue-600 font-bold text-white"
			>
				P
			</div>
			<div>
				<h1 class="text-lg font-semibold tracking-tight text-white">Create your account</h1>
				<p class="text-xs text-zinc-400">Launch your first workspace in seconds</p>
			</div>
		</div>

		{#if form?.error}
			<div
				class="mb-4 rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-sm text-red-300"
			>
				{form.error}
			</div>
		{/if}

		<form method="POST" use:enhance class="space-y-4">
			<div>
				<label for="displayName" class="mb-1 block text-xs font-medium text-zinc-300">
					Full name
				</label>
				<input
					id="displayName"
					name="displayName"
					type="text"
					required
					value={form?.displayName ?? ''}
					placeholder="Ada Lovelace"
					class="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-white placeholder-zinc-500 focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
				/>
			</div>
			<div>
				<label for="email" class="mb-1 block text-xs font-medium text-zinc-300">Work email</label>
				<input
					id="email"
					name="email"
					type="email"
					required
					value={form?.email ?? ''}
					placeholder="ada@acme.dev"
					class="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-white placeholder-zinc-500 focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
				/>
			</div>
			<div>
				<label for="password" class="mb-1 block text-xs font-medium text-zinc-300">
					Password (min 8 chars)
				</label>
				<input
					id="password"
					name="password"
					type="password"
					minlength="8"
					required
					placeholder="••••••••"
					class="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-white placeholder-zinc-500 focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
				/>
			</div>
			<button
				type="submit"
				class="w-full rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-blue-500"
			>
				Create account
			</button>
		</form>

		<p class="mt-6 text-center text-xs text-zinc-400">
			Already have an account?
			<a href="/sign-in" class="font-medium text-blue-400 hover:text-blue-300">Sign in</a>
		</p>
	</div>
</div>
