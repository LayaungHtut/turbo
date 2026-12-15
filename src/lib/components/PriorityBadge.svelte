<script lang="ts">
	import type { Priority } from '#lib/constants/plane';

	let { priority }: { priority: Priority } = $props();

	const STYLES: Record<Priority, { label: string; classes: string }> = {
		urgent: { label: 'Urgent', classes: 'border-red-500/40 bg-red-500/15 text-red-300' },
		high: { label: 'High', classes: 'border-orange-500/40 bg-orange-500/15 text-orange-300' },
		medium: { label: 'Medium', classes: 'border-amber-500/40 bg-amber-500/15 text-amber-300' },
		low: { label: 'Low', classes: 'border-sky-500/40 bg-sky-500/15 text-sky-300' },
		none: { label: 'None', classes: 'border-zinc-700 bg-zinc-800/70 text-zinc-400' }
	};

	let config = $derived(STYLES[priority] ?? STYLES.none);
</script>

<span
	class="inline-flex items-center rounded border px-1.5 py-0.5 text-[11px] font-medium capitalize {config.classes}"
>
	{config.label}
</span>
