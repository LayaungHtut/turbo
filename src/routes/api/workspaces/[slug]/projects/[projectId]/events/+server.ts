import { error } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { requireProjectAccess } from '#lib/server/permissions';
import { subscribeProjectEvents } from '#lib/server/realtime';

export const GET: RequestHandler = async ({ locals, params, request }) => {
	if (!locals.user) throw error(401, 'Unauthorized');
	const { project } = await requireProjectAccess(locals.user.id, params.slug, params.projectId);

	const encoder = new TextEncoder();
	let cleanup: (() => void) | null = null;

	const stream = new ReadableStream<Uint8Array>({
		start(controller) {
			const send = (chunk: string) => {
				try {
					controller.enqueue(encoder.encode(chunk));
				} catch {
					// Stream closed
				}
			};

			send(`event: connected\ndata: ${JSON.stringify({ projectId: project.id })}\n\n`);

			const unsubscribe = subscribeProjectEvents(project.id, (evt) => {
				send(`event: message\ndata: ${JSON.stringify(evt)}\n\n`);
			});

			const heartbeat = setInterval(() => {
				send(`: heartbeat\n\n`);
			}, 25_000);

			cleanup = () => {
				clearInterval(heartbeat);
				unsubscribe();
			};

			request.signal.addEventListener('abort', () => {
				cleanup?.();
				try {
					controller.close();
				} catch {
					// Already closed
				}
			});
		},
		cancel() {
			cleanup?.();
		}
	});

	return new Response(stream, {
		headers: {
			'Content-Type': 'text/event-stream',
			'Cache-Control': 'no-cache, no-transform',
			Connection: 'keep-alive'
		}
	});
};
