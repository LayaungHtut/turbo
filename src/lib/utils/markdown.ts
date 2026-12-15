function escapeHtml(raw: string): string {
	return raw
		.replace(/&/g, '&amp;')
		.replace(/</g, '&lt;')
		.replace(/>/g, '&gt;')
		.replace(/"/g, '&quot;')
		.replace(/'/g, '&#39;');
}

/**
 * Safe, zero-dependency Markdown-to-HTML preview renderer (escapes raw HTML first to prevent XSS).
 */
export function renderSafeMarkdown(markdown: string): string {
	const escaped = escapeHtml(markdown);
	const lines = escaped.split(/\r?\n/);

	const htmlLines = lines.map((line) => {
		if (/^###\s+/.test(line)) {
			return `<h3 class="mt-3 text-base font-semibold text-white">${line.replace(/^###\s+/, '')}</h3>`;
		}
		if (/^##\s+/.test(line)) {
			return `<h2 class="mt-4 text-lg font-semibold text-white">${line.replace(/^##\s+/, '')}</h2>`;
		}
		if (/^#\s+/.test(line)) {
			return `<h1 class="mt-4 text-xl font-bold text-white">${line.replace(/^#\s+/, '')}</h1>`;
		}
		if (/^- \[x\]\s+/i.test(line)) {
			return `<div class="flex items-center gap-2 text-zinc-300"><span>☑</span><span class="line-through text-zinc-500">${line.replace(/^- \[x\]\s+/i, '')}</span></div>`;
		}
		if (/^- \[ \]\s+/.test(line)) {
			return `<div class="flex items-center gap-2 text-zinc-200"><span>☐</span><span>${line.replace(/^- \[ \]\s+/, '')}</span></div>`;
		}
		if (/^[-*]\s+/.test(line)) {
			return `<li class="ml-4 list-disc text-zinc-200">${line.replace(/^[-*]\s+/, '')}</li>`;
		}
		if (!line.trim()) return '<br />';

		let formatted = line
			.replace(/\*\*(.+?)\*\*/g, '<strong class="font-semibold text-white">$1</strong>')
			.replace(/\*(.+?)\*/g, '<em class="italic">$1</em>')
			.replace(
				/`([^`]+)`/g,
				'<code class="rounded bg-zinc-800 px-1 py-0.5 font-mono text-xs text-blue-300">$1</code>'
			)
			.replace(
				/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g,
				'<a href="$2" target="_blank" rel="noopener noreferrer" class="text-blue-400 underline hover:text-blue-300">$1</a>'
			);
		return `<p class="text-zinc-200">${formatted}</p>`;
	});

	return htmlLines.join('\n');
}
