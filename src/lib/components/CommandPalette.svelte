<script lang="ts">
	import { goto } from '$app/navigation';

	interface ProjectNav {
		id: string;
		name: string;
		identifier: string;
		emoji: string | null;
	}

	let {
		workspaceSlug,
		projects,
		open = $bindable(false)
	}: {
		workspaceSlug: string;
		projects: ProjectNav[];
		open?: boolean;
	} = $props();

	let query = $state('');
	let searching = $state(false);
	let results = $state<{
		issues: Array<{
			id: string;
			projectId: string;
			sequenceId: number;
			name: string;
			projectIdentifier: string;
		}>;
		pages: Array<{ id: string; projectId: string | null; name: string }>;
	}>({ issues: [], pages: [] });

	function handleGlobalKeydown(e: KeyboardEvent) {
		if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
			e.preventDefault();
			open = !open;
		} else if (e.key === 'Escape' && open) {
			open = false;
		}
	}

	$effect(() => {
		if (!open) {
			query = '';
			results = { issues: [], pages: [] };
			return;
		}
		const q = query.trim();
		if (!q) {
			results = { issues: [], pages: [] };
			return;
		}
		const timer = setTimeout(async () => {
			searching = true;
			try {
				const res = await fetch(
					`/api/workspaces/${workspaceSlug}/search?q=${encodeURIComponent(q)}`
				);
				if (res.ok) results = await res.json();
			} finally {
				searching = false;
			}
		}, 180);
		return () => clearTimeout(timer);
	});

	async function navigateTo(href: string) {
		open = false;
		await goto(href);
	}
</script>

<svelte:window onkeydown={handleGlobalKeydown} />

{#if open}
	<div class="fixed inset-0 z-50 flex items-start justify-center bg-black/60 pt-24 p-4 backdrop-blur-xs">
		<button
			type="button"
			aria-label="Close command palette"
			class="fixed inset-0 cursor-default"
			onclick={() => (open = false)}
		></button>

		<div
			class="relative z-10 w-full max-w-xl overflow-hidden rounded-xl border border-zinc-800 bg-zinc-900 shadow-2xl"
		>
			<div class="flex items-center gap-2 border-b border-zinc-800 px-4 py-3">
				<span class="text-xs text-zinc-500">⌘K</span>
				<input
					type="text"
					bind:value={query}
					placeholder="Search work items, pages, or jump to a section..."
					class="w-full border-0 bg-transparent p-0 text-sm text-white placeholder-zinc-500 focus:ring-0"
				/>
				<button
					type="button"
					onclick={() => (open = false)}
					class="rounded bg-zinc-800 px-1.5 py-0.5 text-[10px] text-zinc-400"
				>
					ESC
				</button>
			</div>

			<div class="max-h-96 overflow-y-auto p-2">
				{#if searching}
					<p class="px-3 py-4 text-xs text-zinc-500">Searching workspace...</p>
				{:else if query.trim()}
					{#if results.issues.length > 0}
						<p class="px-3 py-1.5 text-[10px] font-semibold uppercase tracking-wider text-zinc-500">
							Work Items
						</p>
						{#each results.issues as item (item.id)}
							<button
								type="button"
								onclick={() =>
									navigateTo(
										`/${workspaceSlug}/projects/${item.projectId}/issues?search=${encodeURIComponent(item.name)}`
									)}
								class="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-xs text-zinc-200 hover:bg-zinc-800"
							>
								<span class="font-mono text-zinc-400">
									{item.projectIdentifier}-{item.sequenceId}
								</span>
								<span class="truncate">{item.name}</span>
							</button>
						{/each}
					{/if}

					{#if results.pages.length > 0}
						<p class="mt-2 px-3 py-1.5 text-[10px] font-semibold uppercase tracking-wider text-zinc-500">
							Pages
						</p>
						{#each results.pages as p (p.id)}
							{#if p.projectId}
								<button
									type="button"
									onclick={() => navigateTo(`/${workspaceSlug}/projects/${p.projectId}/pages`)}
									class="block w-full rounded-lg px-3 py-2 text-left text-xs text-zinc-200 hover:bg-zinc-800"
								>
									📄 {p.name}
								</button>
							{/if}
						{/each}
					{/if}

					{#if results.issues.length === 0 && results.pages.length === 0}
						<p class="px-3 py-4 text-xs text-zinc-500">No matches found for “{query}”.</p>
					{/if}
				{:else}
					<p class="px-3 py-1.5 text-[10px] font-semibold uppercase tracking-wider text-zinc-500">
						Quick Navigation
					</p>
					{#each [
						{ label: 'Workspace Home', href: `/${workspaceSlug}` },
						{ label: 'Analytics Dashboard', href: `/${workspaceSlug}/analytics` },
						{ label: 'Notifications Inbox', href: `/${workspaceSlug}/notifications` },
						{ label: 'Webhooks Settings', href: `/${workspaceSlug}/settings/webhooks` },
						{ label: 'API Tokens (Public REST v1)', href: `/${workspaceSlug}/settings/api-tokens` }
					] as nav (nav.href)}
						<button
							type="button"
							onclick={() => navigateTo(nav.href)}
							class="block w-full rounded-lg px-3 py-2 text-left text-xs text-zinc-200 hover:bg-zinc-800"
						>
							{nav.label}
						</button>
					{/each}

					{#if projects.length > 0}
						<p class="mt-2 px-3 py-1.5 text-[10px] font-semibold uppercase tracking-wider text-zinc-500">
							Projects
						</p>
						{#each projects as proj (proj.id)}
							<button
								type="button"
								onclick={() => navigateTo(`/${workspaceSlug}/projects/${proj.id}/issues`)}
								class="flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-xs text-zinc-200 hover:bg-zinc-800"
							>
								<span>{proj.emoji ?? '📁'} {proj.name}</span>
								<span class="font-mono text-[10px] text-zinc-500">{proj.identifier}</span>
							</button>
						{/each}
					{/if}
				{/if}
			</div>
		</div>
	</div>
{/if}
