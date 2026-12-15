<script lang="ts">
	import type { BurndownPoint } from '#lib/utils/burndown';

	let { points }: { points: BurndownPoint[] } = $props();

	const W = 640;
	const H = 180;
	const PAD = 24;

	let maxVal = $derived(
		Math.max(1, ...points.map((p) => Math.max(p.idealRemaining, p.actualRemaining)))
	);

	function xFor(idx: number) {
		if (points.length <= 1) return PAD;
		return PAD + (idx / (points.length - 1)) * (W - PAD * 2);
	}

	function yFor(val: number) {
		return H - PAD - (val / maxVal) * (H - PAD * 2);
	}

	let idealPath = $derived(
		points.map((p, i) => `${i === 0 ? 'M' : 'L'} ${xFor(i).toFixed(1)} ${yFor(p.idealRemaining).toFixed(1)}`).join(' ')
	);

	let actualPath = $derived(
		points.map((p, i) => `${i === 0 ? 'M' : 'L'} ${xFor(i).toFixed(1)} ${yFor(p.actualRemaining).toFixed(1)}`).join(' ')
	);
</script>

{#if points.length >= 2}
	<div class="rounded-xl border border-zinc-800 bg-zinc-900/40 p-5">
		<div class="mb-3 flex items-center justify-between">
			<h2 class="text-xs font-semibold uppercase tracking-wider text-zinc-400">
				Sprint Burndown
			</h2>
			<div class="flex items-center gap-4 text-[11px] text-zinc-400">
				<span class="flex items-center gap-1.5">
					<span class="inline-block h-0.5 w-4 bg-zinc-500"></span> Ideal
				</span>
				<span class="flex items-center gap-1.5">
					<span class="inline-block h-0.5 w-4 bg-blue-500"></span> Actual Remaining
				</span>
			</div>
		</div>

		<svg viewBox="0 0 {W} {H}" class="h-44 w-full overflow-visible">
			<!-- Baseline -->
			<line
				x1={PAD}
				y1={H - PAD}
				x2={W - PAD}
				y2={H - PAD}
				stroke="#27272a"
				stroke-width="1"
			/>
			<!-- Ideal line -->
			<path d={idealPath} fill="none" stroke="#71717a" stroke-width="1.5" stroke-dasharray="4 4" />
			<!-- Actual line -->
			<path d={actualPath} fill="none" stroke="#3b82f6" stroke-width="2.5" stroke-linejoin="round" />

			<text x={PAD} y={H - 4} fill="#71717a" font-size="10">{points[0]?.date}</text>
			<text x={W - PAD} y={H - 4} text-anchor="end" fill="#71717a" font-size="10">
				{points[points.length - 1]?.date}
			</text>
		</svg>
	</div>
{/if}
