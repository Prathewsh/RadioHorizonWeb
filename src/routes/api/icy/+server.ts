import { json } from '@sveltejs/kit';
import { env } from '$env/dynamic/private';
import type { RequestHandler } from './$types';

async function readStreamBytes(
	stream: ReadableStream<Uint8Array>,
	targetBytes: number,
	controller: AbortController
): Promise<Uint8Array> {
	const reader = stream.getReader();
	const chunks: Uint8Array[] = [];
	let total = 0;

	while (total < targetBytes) {
		const { value, done } = await reader.read();
		if (done || !value) break;
		chunks.push(value);
		total += value.length;
	}
	controller.abort();

	const buffer = new Uint8Array(total);
	let offset = 0;
	for (const chunk of chunks) {
		buffer.set(chunk, offset);
		offset += chunk.length;
	}
	return buffer;
}

async function identifyWithAudD(audioBytes: Uint8Array, apiToken: string): Promise<string | null> {
	try {
		const form = new FormData();
		form.append('api_token', apiToken);
		form.append('file', new Blob([audioBytes.buffer as ArrayBuffer], { type: 'audio/mpeg' }), 'clip.mp3');

		const res = await fetch('https://api.audd.io/', { method: 'POST', body: form });
		if (!res.ok) return null;
		const data = await res.json();
		const result = data?.result;
		if (result?.artist && result?.title) {
			return `${result.artist} - ${result.title}`;
		}
		return result?.title ?? null;
	} catch {
		return null;
	}
}

export const GET: RequestHandler = async ({ url }) => {
	const streamUrl = url.searchParams.get('url');
	if (!streamUrl) return json({ title: null }, { status: 400 });

	let parsed: URL;
	try {
		parsed = new URL(streamUrl);
		if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
			return json({ title: null }, { status: 400 });
		}
	} catch {
		return json({ title: null }, { status: 400 });
	}

	const controller = new AbortController();
	const timeout = setTimeout(() => controller.abort(), 5000);

	try {
		const res = await fetch(parsed.toString(), {
			headers: { 'Icy-MetaData': '1' },
			signal: controller.signal
		});
		if (!res.body) return json({ title: null });

		const metaint = Number(res.headers.get('icy-metaint') ?? '0');
		if (metaint > 0) {
			const buffer = await readStreamBytes(res.body, metaint + 4096, controller);
			if (buffer.length > metaint) {
				const metaLen = buffer[metaint] * 16;
				if (metaLen > 0 && buffer.length >= metaint + 1 + metaLen) {
					const metaText = new TextDecoder().decode(
						buffer.slice(metaint + 1, metaint + 1 + metaLen)
					);
					const match = metaText.match(/StreamTitle='([^']+)'/i);
					if (match?.[1]?.trim()) {
						return json({ title: match[1].trim() });
					}
				}
			}
		}

		const auddToken = env.AUDD_API_TOKEN?.trim();
		if (auddToken) {
			const clip = await readStreamBytes(res.body, 64 * 1024, controller);
			if (clip.length > 8192) {
				const title = await identifyWithAudD(clip, auddToken);
				return json({ title });
			}
		}

		return json({ title: null });
	} catch {
		return json({ title: null });
	} finally {
		clearTimeout(timeout);
	}
};
