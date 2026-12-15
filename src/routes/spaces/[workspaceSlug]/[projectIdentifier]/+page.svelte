<script lang="ts">
	import { invalidateAll } from '$app/navigation';
	import PriorityBadge from '#lib/components/PriorityBadge.svelte';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	let grouped = $derived(
		data.states.map((st) => ({
			state: st,
			items: data.issues.filter((i) => i.stateId === st.id)
		}))
	);

	async function toggleVote(issueId: string) {
		if (!data.isSignedIn) {
			window.location.href = '/sign-in';
			return;
		}
		const res = await fetch(
			`/api/spaces/${data.workspace.slug}/${data.project.identifier}/vote`,
			{
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({ issueId })
			}
		);
		if (res.ok) await invalidateAll();
	}
</script>

<svelte:head>
	<title>{data.project.name} · Public Space</title>
</svelte:head>

<div class="min-h-screen bg-zinc-950 text-zinc-100">
	<header class="border-b border-zinc-800/80 bg-zinc-900/50 px-6 py-4">
		<div class="mx-auto flex max-w-7xl items-center justify-between">
			<div class="flex items-center gap-3">
				<span class="text-xl">{data.project.emoji ?? '🚀'}</span>
				<div>
					<h1 class="text-base font-semibold text-white">
						{data.project.name}
						<span class="ml-2 rounded bg-blue-600/20 px-2 py-0.5 text-[10px] font-medium text-blue-300">
							Public Roadmap
						</span>
					</h1>
					<p class="text-xs text-zinc-400">
						Published by {data.workspace.name}
					</p>
				</div>
			</div>
			{#if !data.isSignedIn}
				<a
					href="/sign-in"
					class="rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-1.5 text-xs font-medium text-zinc-200 hover:bg-zinc-800"
				>
					Sign in to vote
				</a>
			{/if}
		</div>
	</header>

	<main class="mx-auto max-w-7xl p-6">
		<div class="flex gap-4 overflow-x-auto pb-4">
			{#each grouped as col (col.state.id)}
				<div class="flex w-80 shrink-0 flex-col rounded-xl border border-zinc-800 bg-zinc-900/40">
					<div class="flex items-center gap-2 border-b border-zinc-800 px-4 py-3">
						<span class="h-2.5 w-2.5 rounded-full" style="background-color: {col.state.color}"></span>
						<h2 class="text-xs font-semibold text-zinc-200">{col.state.name}</h2>
						<span class="ml-auto rounded bg-zinc-800 px-1.5 py-0.5 text-[11px] text-zinc-400">
							{col.items.length}
						</span>
					</div>
					<div class="space-y-2.5 p-3">
						{#each col.items as item (item.id)}
							<div class="rounded-lg border border-zinc-800 bg-zinc-950 p-3">
								<div class="mb-1.5 flex items-center justify-between">
									<span class="font-mono text-[11px] text-zinc-400">
										{data.project.identifier}-{item.sequenceId}
									</span>
									<PriorityBadge priority={item.priority} />
								</div>
								<p class="text-sm font-medium text-zinc-100">{item.name}</p>
								{#if data.board.isVotesEnabled}
									<div class="mt-3 flex items-center justify-between">
										<button
											type="button"
											onclick={() => toggleVote(item.id)}
											class="inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-xs transition {item.hasVoted
												? 'border-blue-500/60 bg-blue-500/15 text-blue-300'
												: 'border-zinc-800 bg-zinc-900 text-zinc-400 hover:border-zinc-700 hover:text-zinc-200'}"
										>
											▲ {item.voteCount}
										</button>
										{#if item.targetDate}
											<span class="text-[11px] text-zinc-500">{item.targetDate}</span>
										{/if}
									</div>
								{/if}
							</div>
						{:else}
							<p class="py-3 text-center text-xs text-zinc-600">Empty</p>
						{/each}
					</div>
				</div>
			{/each}
		</div>
	</main>
</div>
