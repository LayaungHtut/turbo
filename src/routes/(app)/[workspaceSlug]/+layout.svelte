<script lang="ts">
	import { invalidateAll } from '$app/navigation';
	import { page } from '$app/state';
	import CommandPalette from '#lib/components/CommandPalette.svelte';
	import type { LayoutProps } from './$types';

	let { data, children }: LayoutProps = $props();

	let paletteOpen = $state(false);
	let showNewProject = $state(false);
	let projectName = $state('');
	let projectIdentifier = $state('');
	let creatingProject = $state(false);
	let projectError = $state('');

	async function createNewProject() {
		if (!projectName.trim() || !projectIdentifier.trim()) return;
		creatingProject = true;
		projectError = '';
		try {
			const res = await fetch(`/api/workspaces/${data.workspace.slug}/projects`, {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({ name: projectName, identifier: projectIdentifier })
			});
			if (!res.ok) {
				const err = await res.json().catch(() => ({}));
				projectError = err.message ?? 'Could not create project';
				return;
			}
			projectName = '';
			projectIdentifier = '';
			showNewProject = false;
			await invalidateAll();
		} finally {
			creatingProject = false;
		}
	}
</script>

<div class="flex h-screen overflow-hidden bg-zinc-950 text-zinc-100">
	<!-- Sidebar -->
	<aside class="flex w-64 shrink-0 flex-col border-r border-zinc-800/80 bg-zinc-900/50">
		<div class="flex items-center justify-between border-b border-zinc-800/80 px-4 py-3.5">
			<a href="/{data.workspace.slug}" class="flex min-w-0 items-center gap-2.5">
				<div
					class="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-blue-600 text-xs font-bold text-white"
				>
					{data.workspace.name.slice(0, 1).toUpperCase()}
				</div>
				<span class="truncate text-sm font-semibold text-white">{data.workspace.name}</span>
			</a>
			<a
				href="/create-workspace"
				title="New workspace"
				class="rounded p-1 text-xs text-zinc-400 hover:bg-zinc-800 hover:text-white"
			>
				+
			</a>
		</div>

		<nav class="flex-1 space-y-5 overflow-y-auto px-3 py-4">
			<button
				type="button"
				onclick={() => (paletteOpen = true)}
				class="flex w-full items-center justify-between rounded-lg border border-zinc-800 bg-zinc-950/80 px-2.5 py-1.5 text-xs text-zinc-400 transition hover:border-zinc-700 hover:text-zinc-200"
			>
				<span>Search workspace...</span>
				<span class="rounded bg-zinc-800 px-1.5 py-0.5 font-mono text-[10px] text-zinc-400">
					⌘K
				</span>
			</button>

			<div class="space-y-1">
				{#each [
					{ label: 'Home', href: `/${data.workspace.slug}`, exact: true },
					{ label: 'My Work', href: `/${data.workspace.slug}/profile`, exact: false },
					{ label: 'Drafts', href: `/${data.workspace.slug}/drafts`, exact: false },
					{ label: 'Analytics', href: `/${data.workspace.slug}/analytics`, exact: false },
					{ label: 'Notifications', href: `/${data.workspace.slug}/notifications`, exact: false },
					{ label: 'Members', href: `/${data.workspace.slug}/settings/members`, exact: false },
					{ label: 'Webhooks', href: `/${data.workspace.slug}/settings/webhooks`, exact: false },
					{ label: 'API Tokens', href: `/${data.workspace.slug}/settings/api-tokens`, exact: false },
					...(data.user.isSuperuser
						? [{ label: 'God Mode', href: '/god-mode', exact: true }]
						: [])
				] as item (item.href)}
					{@const active = item.exact
						? page.url.pathname === item.href
						: page.url.pathname.startsWith(item.href)}
					<a
						href={item.href}
						class="flex items-center gap-2 rounded-lg px-2.5 py-1.5 text-xs font-medium transition {active
							? 'bg-zinc-800 text-white'
							: 'text-zinc-400 hover:bg-zinc-800/50 hover:text-zinc-100'}"
					>
						{item.label}
					</a>
				{/each}
			</div>

			<div>
				<div class="mb-2 flex items-center justify-between px-2.5">
					<span class="text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
						Projects
					</span>
					<button
						type="button"
						onclick={() => (showNewProject = true)}
						class="rounded px-1.5 py-0.5 text-xs text-zinc-400 hover:bg-zinc-800 hover:text-white"
					>
						+
					</button>
				</div>

				<div class="space-y-3">
					{#each data.projects as proj (proj.id)}
						{@const base = `/${data.workspace.slug}/projects/${proj.id}`}
						<div>
							<div class="mb-1 flex items-center gap-2 px-2.5 text-xs font-semibold text-zinc-200">
								<span>{proj.emoji ?? '📁'}</span>
								<span class="truncate">{proj.name}</span>
								<span class="ml-auto font-mono text-[10px] text-zinc-500">{proj.identifier}</span>
							</div>
							<div class="ml-3 space-y-0.5 border-l border-zinc-800 pl-2">
								{#each [
									{ label: 'Work Items', href: `${base}/issues` },
									{ label: 'Cycles', href: `${base}/cycles` },
									{ label: 'Modules', href: `${base}/modules` },
									{ label: 'Views', href: `${base}/views` },
									{ label: 'Intake', href: `${base}/intake` },
									{ label: 'Pages', href: `${base}/pages` },
									{ label: 'Archives', href: `${base}/archives` },
									{ label: 'Settings', href: `${base}/settings` }
								] as navItem (navItem.href)}
									<a
										href={navItem.href}
										class="block rounded-md px-2 py-1 text-xs transition {page.url.pathname.startsWith(
											navItem.href
										)
											? 'bg-blue-600/20 font-medium text-blue-300'
											: 'text-zinc-400 hover:bg-zinc-800/50 hover:text-zinc-200'}"
									>
										{navItem.label}
									</a>
								{/each}
							</div>
						</div>
					{:else}
						<p class="px-2.5 text-xs text-zinc-500">No projects yet.</p>
					{/each}
				</div>
			</div>
		</nav>

		<div class="flex items-center justify-between border-t border-zinc-800/80 px-4 py-3">
			<div class="min-w-0">
				<p class="truncate text-xs font-medium text-zinc-200">{data.user.displayName}</p>
				<p class="truncate text-[11px] text-zinc-500">{data.user.email}</p>
			</div>
			<form method="POST" action="/sign-out">
				<button
					type="submit"
					class="rounded px-2 py-1 text-xs text-zinc-400 hover:bg-zinc-800 hover:text-white"
				>
					Sign out
				</button>
			</form>
		</div>
	</aside>

	<!-- Main Content -->
	<main class="flex min-w-0 flex-1 flex-col overflow-hidden">
		{@render children()}
	</main>
</div>

<CommandPalette
	workspaceSlug={data.workspace.slug}
	projects={data.projects}
	bind:open={paletteOpen}
/>

{#if showNewProject}
	<div class="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs">
		<div class="w-full max-w-md rounded-xl border border-zinc-800 bg-zinc-900 p-6 shadow-2xl">
			<h2 class="text-base font-semibold text-white">Create Project</h2>
			{#if projectError}
				<p class="mt-2 text-xs text-red-400">{projectError}</p>
			{/if}
			<form
				onsubmit={(e) => {
					e.preventDefault();
					createNewProject();
				}}
				class="mt-4 space-y-3"
			>
				<div>
					<label for="proj-name" class="mb-1 block text-xs text-zinc-400">Project Name</label>
					<input
						id="proj-name"
						type="text"
						required
						bind:value={projectName}
						placeholder="Mobile App"
						class="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-white"
					/>
				</div>
				<div>
					<label for="proj-id" class="mb-1 block text-xs text-zinc-400">
						Identifier (e.g. MOB)
					</label>
					<input
						id="proj-id"
						type="text"
						required
						maxlength="12"
						bind:value={projectIdentifier}
						placeholder="MOB"
						class="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 font-mono text-sm uppercase text-white"
					/>
				</div>
				<div class="flex justify-end gap-2 pt-2">
					<button
						type="button"
						onclick={() => (showNewProject = false)}
						class="rounded-lg px-3 py-1.5 text-xs text-zinc-400 hover:text-white"
					>
						Cancel
					</button>
					<button
						type="submit"
						disabled={creatingProject}
						class="rounded-lg bg-blue-600 px-4 py-1.5 text-xs font-medium text-white hover:bg-blue-500 disabled:opacity-50"
					>
						{creatingProject ? 'Creating...' : 'Create'}
					</button>
				</div>
			</form>
		</div>
	</div>
{/if}
