<script lang="ts">
	import { renderSafeMarkdown } from '#lib/utils/markdown';

	let {
		value = $bindable(''),
		placeholder = 'Write markdown...',
		rows = 12
	}: {
		value?: string;
		placeholder?: string;
		rows?: number;
	} = $props();

	let mode = $state<'write' | 'preview'>('write');

	function insertSnippet(prefix: string, suffix = '') {
		value = `${value}${value && !value.endsWith('\n') ? '\n' : ''}${prefix}${suffix}`;
	}

	let previewHtml = $derived(renderSafeMarkdown(value));
</script>

<div class="flex flex-1 flex-col overflow-hidden rounded-xl border border-zinc-800 bg-zinc-900/40">
	<div class="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-800 bg-zinc-900/70 px-3 py-2">
		<div class="flex flex-wrap items-center gap-1">
			{#each [
				{ label: 'H2', action: () => insertSnippet('## Heading') },
				{ label: 'Bold', action: () => insertSnippet('**bold**') },
				{ label: 'Italic', action: () => insertSnippet('*italic*') },
				{ label: 'Code', action: () => insertSnippet('`code`') },
				{ label: 'Checklist', action: () => insertSnippet('- [ ] Task item') }
			] as btn (btn.label)}
				<button
					type="button"
					onclick={btn.action}
					disabled={mode === 'preview'}
					class="rounded px-2 py-1 text-[11px] font-medium text-zinc-300 hover:bg-zinc-800 disabled:opacity-40"
				>
					{btn.label}
				</button>
			{/each}
		</div>

		<div class="flex rounded-md border border-zinc-800 bg-zinc-950 p-0.5 text-[11px]">
			<button
				type="button"
				onclick={() => (mode = 'write')}
				class="rounded px-2 py-0.5 {mode === 'write' ? 'bg-zinc-800 text-white' : 'text-zinc-400'}"
			>
				Write
			</button>
			<button
				type="button"
				onclick={() => (mode = 'preview')}
				class="rounded px-2 py-0.5 {mode === 'preview' ? 'bg-zinc-800 text-white' : 'text-zinc-400'}"
			>
				Preview
			</button>
		</div>
	</div>

	{#if mode === 'write'}
		<textarea
			{rows}
			bind:value
			{placeholder}
			class="flex-1 resize-none border-0 bg-transparent p-4 font-mono text-sm leading-relaxed text-zinc-100 placeholder-zinc-500 focus:ring-0"
		></textarea>
	{:else}
		<div class="flex-1 space-y-1.5 overflow-y-auto p-4 text-sm leading-relaxed">
			{#if value.trim()}
				<!-- eslint-disable-next-line svelte/no-at-html-tags -->
				{@html previewHtml}
			{:else}
				<p class="text-xs text-zinc-500">Nothing to preview yet.</p>
			{/if}
		</div>
	{/if}
</div>
