<script lang="ts">
	import { PRIORITY_ORDER, type Priority } from '#lib/constants/plane';
	import type { ProjectIssuesStore } from '#lib/stores/issues.svelte';

	let { store }: { store: ProjectIssuesStore } = $props();

	let count = $derived(store.selectedIssueIds.length);
</script>

{#if count > 0}
	<div
		class="fixed bottom-6 left-1/2 z-30 flex -translate-x-1/2 flex-wrap items-center gap-2 rounded-xl border border-zinc-700 bg-zinc-900/95 px-4 py-2.5 shadow-2xl backdrop-blur-md"
	>
		<span class="rounded bg-blue-600/20 px-2 py-0.5 text-xs font-semibold text-blue-300">
			{count} selected
		</span>

		<select
			aria-label="Bulk change state"
			onchange={(e) => {
				const val = e.currentTarget.value;
				if (!val) return;
				void store.runBulkAction({ action: 'updateState', stateId: val });
				e.currentTarget.value = '';
			}}
			class="rounded-md border border-zinc-700 bg-zinc-950 px-2 py-1 text-xs text-zinc-200"
		>
			<option value="">Move to state...</option>
			{#each store.states as st (st.id)}
				<option value={st.id}>{st.name}</option>
			{/each}
		</select>

		<select
			aria-label="Bulk change priority"
			onchange={(e) => {
				const val = e.currentTarget.value as Priority | '';
				if (!val) return;
				void store.runBulkAction({ action: 'updatePriority', priority: val });
				e.currentTarget.value = '';
			}}
			class="rounded-md border border-zinc-700 bg-zinc-950 px-2 py-1 text-xs capitalize text-zinc-200"
		>
			<option value="">Set priority...</option>
			{#each PRIORITY_ORDER as p (p)}
				<option value={p}>{p}</option>
			{/each}
		</select>

		<button
			type="button"
			onclick={() => store.runBulkAction({ action: 'archive' })}
			class="rounded-md border border-zinc-700 px-2.5 py-1 text-xs text-zinc-200 hover:bg-zinc-800"
		>
			Archive
		</button>

		<button
			type="button"
			onclick={() => store.runBulkAction({ action: 'delete' })}
			class="rounded-md border border-red-500/40 bg-red-500/10 px-2.5 py-1 text-xs text-red-300 hover:bg-red-500/20"
		>
			Delete
		</button>

		<button
			type="button"
			onclick={() => store.clearSelection()}
			class="ml-1 text-xs text-zinc-400 hover:text-white"
		>
			Clear
		</button>
	</div>
{/if}
