<script lang="ts">
	import type { ProjectIssuesStore } from '#lib/stores/issues.svelte';
	import { buildMonthGrid, formatIsoDate } from '#lib/utils/calendar';
	import PriorityBadge from './PriorityBadge.svelte';

	let { store }: { store: ProjectIssuesStore } = $props();

	const now = new Date();
	let year = $state(now.getUTCFullYear());
	let month = $state(now.getUTCMonth());

	let cells = $derived(buildMonthGrid(year, month));
	let monthLabel = $derived(
		new Date(Date.UTC(year, month, 1)).toLocaleString('en-US', {
			month: 'long',
			year: 'numeric',
			timeZone: 'UTC'
		})
	);

	let issuesByDate = $derived.by(() => {
		const map = new Map<string, typeof store.filteredIssues>();
		for (const issue of store.filteredIssues) {
			const dateKey = issue.targetDate ?? issue.startDate;
			if (!dateKey) continue;
			const list = map.get(dateKey) ?? [];
			list.push(issue);
			map.set(dateKey, list);
		}
		return map;
	});

	const todayIso = formatIsoDate(now);

	function prevMonth() {
		if (month === 0) {
			month = 11;
			year -= 1;
		} else {
			month -= 1;
		}
	}

	function nextMonth() {
		if (month === 11) {
			month = 0;
			year += 1;
		} else {
			month += 1;
		}
	}
</script>

<div class="flex h-full flex-col rounded-xl border border-zinc-800 bg-zinc-900/40">
	<div class="flex items-center justify-between border-b border-zinc-800 px-4 py-3">
		<h2 class="text-sm font-semibold text-white">{monthLabel}</h2>
		<div class="flex items-center gap-1.5">
			<button
				type="button"
				onclick={prevMonth}
				class="rounded-md border border-zinc-800 bg-zinc-900 px-2.5 py-1 text-xs text-zinc-300 hover:bg-zinc-800"
			>
				Prev
			</button>
			<button
				type="button"
				onclick={() => {
					year = now.getUTCFullYear();
					month = now.getUTCMonth();
				}}
				class="rounded-md border border-zinc-800 bg-zinc-900 px-2.5 py-1 text-xs text-zinc-300 hover:bg-zinc-800"
			>
				Today
			</button>
			<button
				type="button"
				onclick={nextMonth}
				class="rounded-md border border-zinc-800 bg-zinc-900 px-2.5 py-1 text-xs text-zinc-300 hover:bg-zinc-800"
			>
				Next
			</button>
		</div>
	</div>

	<div class="grid grid-cols-7 border-b border-zinc-800 bg-zinc-900/70 text-center text-[11px] font-medium text-zinc-400">
		{#each ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as day (day)}
			<div class="py-2">{day}</div>
		{/each}
	</div>

	<div class="grid flex-1 grid-cols-7 grid-rows-6 divide-x divide-y divide-zinc-800/70">
		{#each cells as cell (cell.isoDate)}
			{@const dayIssues = issuesByDate.get(cell.isoDate) ?? []}
			<div
				class="flex min-h-24 flex-col p-1.5 {cell.inCurrentMonth
					? 'bg-zinc-950/60'
					: 'bg-zinc-950/20 text-zinc-600'}"
			>
				<div class="mb-1 flex items-center justify-between">
					<span
						class="inline-flex h-5 w-5 items-center justify-center rounded-full text-[11px] {cell.isoDate ===
						todayIso
							? 'bg-blue-600 font-semibold text-white'
							: cell.inCurrentMonth
								? 'text-zinc-300'
								: 'text-zinc-600'}"
					>
						{cell.dayOfMonth}
					</span>
				</div>
				<div class="space-y-1 overflow-y-auto">
					{#each dayIssues as issue (issue.id)}
						<button
							type="button"
							onclick={() => (store.selectedIssueId = issue.id)}
							class="flex w-full items-center justify-between gap-1 rounded border border-zinc-800 bg-zinc-900 px-1.5 py-1 text-left text-[11px] text-zinc-200 hover:border-blue-500/60"
						>
							<span class="truncate">{issue.name}</span>
							<PriorityBadge priority={issue.priority} />
						</button>
					{/each}
				</div>
			</div>
		{/each}
	</div>
</div>
