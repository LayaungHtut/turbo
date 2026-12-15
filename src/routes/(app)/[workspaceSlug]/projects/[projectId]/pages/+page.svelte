<script lang="ts">
	import { invalidateAll } from '$app/navigation';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	let selectedId = $state<string | null>(null);
	let activePage = $derived(data.pages.find((p) => p.id === selectedId) ?? data.pages[0] ?? null);

	let titleDraft = $state('');
	let bodyDraft = $state('');
	let saving = $state(false);

	$effect(() => {
		if (!activePage) return;
		titleDraft = activePage.name;
		bodyDraft = activePage.descriptionHtml.replace(/<[^>]*>/g, '');
	});

	async function createNewPage() {
		const res = await fetch(
			`/api/workspaces/${data.workspace.slug}/projects/${data.project.id}/pages`,
			{
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({ name: 'Untitled Page', descriptionHtml: '<p></p>' })
			}
		);
		if (res.ok) {
			const { page } = (await res.json()) as { page: { id: string } };
			selectedId = page.id;
			await invalidateAll();
		}
	}

	async function savePage() {
		if (!activePage) return;
		saving = true;
		try {
			await fetch(`/api/workspaces/${data.workspace.slug}/projects/${data.project.id}/pages`, {
				method: 'PATCH',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({
					id: activePage.id,
					name: titleDraft,
					descriptionHtml: `<p>${bodyDraft.replace(/\n/g, '</p><p>')}</p>`
				})
			});
			await invalidateAll();
		} finally {
			saving = false;
		}
	}
</script>

<svelte:head>
	<title>{data.project.name} · Pages</title>
</svelte:head>

<div class="flex h-full">
	<aside class="w-64 shrink-0 border-r border-zinc-800/80 bg-zinc-900/30 p-4">
		<div class="mb-4 flex items-center justify-between">
			<h1 class="text-sm font-semibold text-white">Pages</h1>
			<button
				type="button"
				onclick={createNewPage}
				class="rounded-md bg-blue-600 px-2.5 py-1 text-xs font-medium text-white hover:bg-blue-500"
			>
				+ New
			</button>
		</div>
		<div class="space-y-1">
			{#each data.pages as p (p.id)}
				<button
					type="button"
					onclick={() => (selectedId = p.id)}
					class="block w-full truncate rounded-lg px-3 py-2 text-left text-xs transition {activePage?.id ===
					p.id
						? 'bg-zinc-800 font-medium text-white'
						: 'text-zinc-400 hover:bg-zinc-800/50 hover:text-zinc-200'}"
				>
					{p.name || 'Untitled'}
				</button>
			{:else}
				<p class="text-xs text-zinc-500">No pages yet.</p>
			{/each}
		</div>
	</aside>

	<div class="flex flex-1 flex-col p-8">
		{#if activePage}
			<div class="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-4">
				<div class="flex items-center justify-between gap-4">
					<input
						type="text"
						bind:value={titleDraft}
						class="w-full border-0 bg-transparent p-0 text-2xl font-bold text-white focus:ring-0"
						placeholder="Page title"
					/>
					<button
						type="button"
						onclick={savePage}
						disabled={saving}
						class="shrink-0 rounded-lg bg-blue-600 px-4 py-1.5 text-xs font-medium text-white hover:bg-blue-500 disabled:opacity-50"
					>
						{saving ? 'Saving...' : 'Save'}
					</button>
				</div>
				<textarea
					bind:value={bodyDraft}
					placeholder="Write project docs, specs, or meeting notes..."
					class="flex-1 resize-none rounded-xl border border-zinc-800 bg-zinc-900/40 p-4 text-sm leading-relaxed text-zinc-100 placeholder-zinc-500 focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
				></textarea>
			</div>
		{:else}
			<div class="flex flex-1 items-center justify-center text-sm text-zinc-500">
				Create your first project page to start documenting specs.
			</div>
		{/if}
	</div>
</div>
