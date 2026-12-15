<script lang="ts">
	import type { ProjectIssuesStore } from '#lib/stores/issues.svelte';
	import { computeGanttBarSpan, formatIsoDate } from '#lib/utils/calendar';

	let { store }: { store: ProjectIssuesStore } = $props();

	const WINDOW_DAYS = 28;
	let offsetDays = $state(-3);

	let windowStart = $derived.by(() => {
		const base = new Date();
		base.setUTCHours(0, 0, 0, 0);
		return new Date(base.getTime() + offsetDays * 86_400_000);
	});

	let windowStartIso = $derived(formatIsoDate(windowStart));

	let days = $derived.by(() => {
		return Array.from({ length: WINDOW_DAYS }, (_, i) => {
			const d = new Date(windowStart.getTime() + i * 86_400_000);
			return {
				iso: formatIsoDate(d),
				label: `${d.getUTCDate()}`,
				isWeekend: d.getUTCDay() === 0 || d.getUTCDay() === 6
			};
		});
	});

	const stateColorById = $derived(new Map(store.states.map((s) => [s.id, s.color])));
</script>

<div class="flex h-full flex-col overflow-hidden rounded-xl border border-zinc-800 bg-zinc-900/40">
	<div class="flex items-center justify-between border-b border-zinc-800 px-4 py-3">
		<div>
			<h2 class="text-sm font-semibold text-white">Timeline (Gantt)</h2>
			<p class="text-[11px] text-zinc-400">
				28-day window starting {windowStartIso} · Set start or due dates on work items to schedule
			</p>
		</div>
		<div class="flex items-center gap-1.5">
			<button
				type="button"
				onclick={() => (offsetDays -= 7)}
				class="rounded-md border border-zinc-800 bg-zinc-900 px-2.5 py-1 text-xs text-zinc-300 hover:bg-zinc-800"
			>
				← 1w
			</button>
			<button
				type="button"
				onclick={() => (offsetDays = -3)}
				class="rounded-md border border-zinc-800 bg-zinc-900 px-2.5 py-1 text-xs text-zinc-300 hover:bg-zinc-800"
			>
				Today
			</button>
			<button
				type="button"
				onclick={() => (offsetDays += 7)}
				class="rounded-md border border-zinc-800 bg-zinc-900 px-2.5 py-1 text-xs text-zinc-300 hover:bg-zinc-800"
			>
				1w →
			</button>
		</div>
	</div>

	<div class="flex-1 overflow-auto">
		<div class="min-w-[900px]">
			<!-- Header row -->
			<div class="flex border-b border-zinc-800 bg-zinc-900/80 text-[11px] text-zinc-400">
				<div class="w-64 shrink-0 border-r border-zinc-800 px-4 py-2 font-medium">Work Item</div>
				<div class="grid flex-1" style="grid-template-columns: repeat({WINDOW_DAYS}, minmax(0, 1fr))">
					{#each days as d (d.iso)}
						<div
							class="border-r border-zinc-800/50 py-2 text-center {d.isWeekend
								? 'bg-zinc-900/60 text-zinc-500'
								: ''}"
						>
							{d.label}
						</div>
					{/each}
				</div>
			</div>

			<!-- Issue rows -->
			{#each store.filteredIssues as issue (issue.id)}
				{@const span = computeGanttBarSpan({
					startDate: issue.startDate,
					targetDate: issue.targetDate,
					windowStartIso,
					windowDays: WINDOW_DAYS
				})}
				{@const barColor = (issue.stateId && stateColorById.get(issue.stateId)) || '#3B82F6'}
				<div class="flex border-b border-zinc-800/60 hover:bg-zinc-800/30">
					<button
						type="button"
						onclick={() => (store.selectedIssueId = issue.id)}
						class="flex w-64 shrink-0 items-center gap-2 border-r border-zinc-800 px-4 py-2.5 text-left"
					>
						<span class="shrink-0 font-mono text-[11px] text-zinc-400">
							{store.projectIdentifier}-{issue.sequenceId}
						</span>
						<span class="truncate text-xs font-medium text-zinc-200">{issue.name}</span>
					</button>

					<div class="relative flex-1 py-2">
						{#if span}
							<button
								type="button"
								onclick={() => (store.selectedIssueId = issue.id)}
								style="left: {span.leftPct}%; width: {span.widthPct}%; background-color: {barColor};"
								class="absolute top-1.5 h-6 truncate rounded-md px-2 text-left text-[11px] font-medium text-white shadow-sm hover:brightness-110"
								title="{issue.name} ({issue.startDate ?? issue.targetDate} → {issue.targetDate ?? issue.startDate})"
							>
								{issue.name}
							</button>
						{:else}
							<span class="px-3 text-[11px] text-zinc-600">Unscheduled</span>
						{/if}
					</div>
				</div>
			{:else}
				<div class="p-8 text-center text-xs text-zinc-500">No work items to display.</div>
			{/each}
		</div>
	</div>
</div>
