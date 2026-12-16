import { page } from '$app/state';

const ENV_CLIENT_ID = import.meta.env.VITE_SPOTIFY_CLIENT_ID ?? '';
const TOKEN_KEY = 'rh_spotify_token';
const EXPIRY_KEY = 'rh_spotify_expiry';
const VERIFIER_KEY = 'rh_spotify_verifier';
const ENABLED_KEY = 'rh_spotify_enabled';
const CLIENT_ID_KEY = 'rh_spotify_client_id';

export interface SpotifyTrack {
	name: string;
	artist: string;
	album: string;
	artworkUrl: string | null;
	spotifyUrl: string;
}

function generateRandomString(length: number): string {
	const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
	const values = crypto.getRandomValues(new Uint8Array(length));
	return Array.from(values, (v) => chars[v % chars.length]).join('');
}

async function sha256(plain: string): Promise<ArrayBuffer> {
	const encoder = new TextEncoder();
	return crypto.subtle.digest('SHA-256', encoder.encode(plain));
}

function base64urlencode(buffer: ArrayBuffer): string {
	return btoa(String.fromCharCode(...new Uint8Array(buffer)))
		.replace(/\+/g, '-')
		.replace(/\//g, '_')
		.replace(/=+$/, '');
}

class SpotifyStore {
	enabled = $state(false);
	clientId = $state(ENV_CLIENT_ID);
	accessToken = $state<string | null>(null);
	track = $state<SpotifyTrack | null>(null);
	isSearching = $state(false);
	error = $state<string | null>(null);
	private lastQuery = '';

	get isConfigured(): boolean {
		return Boolean(this.clientId.trim());
	}

	get isConnected(): boolean {
		return Boolean(this.accessToken);
	}

	init() {
		if (typeof window === 'undefined') return;
		this.enabled = localStorage.getItem(ENABLED_KEY) === 'true';
		const savedClientId = localStorage.getItem(CLIENT_ID_KEY);
		if (savedClientId) this.clientId = savedClientId;
		const savedToken = localStorage.getItem(TOKEN_KEY);
		const savedExpiry = Number(localStorage.getItem(EXPIRY_KEY) ?? '0');
		if (savedToken && Date.now() < savedExpiry) {
			this.accessToken = savedToken;
		} else {
			localStorage.removeItem(TOKEN_KEY);
			localStorage.removeItem(EXPIRY_KEY);
		}
	}

	setClientId(id: string) {
		this.clientId = id.trim();
		if (typeof window !== 'undefined') {
			if (this.clientId) {
				localStorage.setItem(CLIENT_ID_KEY, this.clientId);
			} else {
				localStorage.removeItem(CLIENT_ID_KEY);
			}
		}
	}

	toggleEnabled() {
		this.enabled = !this.enabled;
		if (typeof window !== 'undefined') {
			localStorage.setItem(ENABLED_KEY, String(this.enabled));
		}
	}

	async handleCallback(): Promise<boolean> {
		if (typeof window === 'undefined') return false;
		const params = new URLSearchParams(window.location.search);
		const code = params.get('code');
		const verifier = localStorage.getItem(VERIFIER_KEY);
		const activeClientId = this.clientId.trim();
		if (!code || !verifier || !activeClientId) return false;

		const redirectUri = `${window.location.origin}${window.location.pathname}`;
		const body = new URLSearchParams({
			client_id: activeClientId,
			grant_type: 'authorization_code',
			code,
			redirect_uri: redirectUri,
			code_verifier: verifier
		});

		try {
			const res = await fetch('https://accounts.spotify.com/api/token', {
				method: 'POST',
				headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
				body
			});
			if (!res.ok) throw new Error('Token exchange failed');
			const data = await res.json();
			this.accessToken = data.access_token;
			localStorage.setItem(TOKEN_KEY, data.access_token);
			localStorage.setItem(EXPIRY_KEY, String(Date.now() + (data.expires_in ?? 3600) * 1000));
			localStorage.removeItem(VERIFIER_KEY);

			params.delete('code');
			params.delete('state');
			const cleanUrl = `${window.location.pathname}${params.toString() ? `?${params.toString()}` : ''}`;
			window.history.replaceState({}, '', cleanUrl);
			return true;
		} catch {
			this.error = 'Spotify auth failed';
			return false;
		}
	}

	async login() {
		const activeClientId = (this.clientId || page.data?.spotifyClientId || '').trim();
		if (!activeClientId) {
			this.error = 'SPOTIFY_CLIENT_ID not found on server';
			return;
		}
		const verifier = generateRandomString(64);
		localStorage.setItem(VERIFIER_KEY, verifier);
		const challenge = base64urlencode(await sha256(verifier));
		const redirectUri = `${window.location.origin}${window.location.pathname}`;

		const params = new URLSearchParams({
			response_type: 'code',
			client_id: activeClientId,
			redirect_uri: redirectUri,
			code_challenge_method: 'S256',
			code_challenge: challenge
		});
		window.location.href = `https://accounts.spotify.com/authorize?${params.toString()}`;
	}

	logout() {
		this.accessToken = null;
		this.track = null;
		this.lastQuery = '';
		localStorage.removeItem(TOKEN_KEY);
		localStorage.removeItem(EXPIRY_KEY);
	}

	async fetchIcyTitle(streamUrl: string): Promise<string | null> {
		const controller = new AbortController();
		const timeout = setTimeout(() => controller.abort(), 4500);
		try {
			const res = await fetch(streamUrl, {
				headers: { 'Icy-MetaData': '1' },
				signal: controller.signal
			});
			const metaint = Number(res.headers.get('icy-metaint') ?? '0');
			if (!metaint || !res.body) return null;

			const reader = res.body.getReader();
			let bytesRead = 0;
			const chunks: Uint8Array[] = [];
			const target = metaint + 4096;

			while (bytesRead < target) {
				const { value, done } = await reader.read();
				if (done || !value) break;
				chunks.push(value);
				bytesRead += value.length;
			}
			controller.abort();

			const buffer = new Uint8Array(bytesRead);
			let offset = 0;
			for (const chunk of chunks) {
				buffer.set(chunk, offset);
				offset += chunk.length;
			}

			if (buffer.length <= metaint) return null;
			const metaLen = buffer[metaint] * 16;
			if (metaLen === 0 || buffer.length < metaint + 1 + metaLen) return null;

			const metaText = new TextDecoder().decode(buffer.slice(metaint + 1, metaint + 1 + metaLen));
			const match = metaText.match(/StreamTitle='([^']+)'/i);
			return match?.[1]?.trim() || null;
		} catch {
			return null;
		} finally {
			clearTimeout(timeout);
		}
	}

	async searchTrack(query: string) {
		const trimmed = query.trim();
		if (!trimmed || !this.accessToken || trimmed === this.lastQuery) return;
		this.lastQuery = trimmed;
		this.isSearching = true;
		this.error = null;

		try {
			const res = await fetch(
				`https://api.spotify.com/v1/search?q=${encodeURIComponent(trimmed)}&type=track&limit=1`,
				{
					headers: { Authorization: `Bearer ${this.accessToken}` }
				}
			);
			if (res.status === 401) {
				this.logout();
				return;
			}
			if (!res.ok) throw new Error('Search failed');
			const data = await res.json();
			const item = data?.tracks?.items?.[0];
			if (item) {
				this.track = {
					name: item.name,
					artist: item.artists?.map((a: { name: string }) => a.name).join(', ') ?? '',
					album: item.album?.name ?? '',
					artworkUrl: item.album?.images?.[1]?.url ?? item.album?.images?.[0]?.url ?? null,
					spotifyUrl: item.external_urls?.spotify ?? 'https://open.spotify.com'
				};
			} else {
				this.track = null;
			}
		} catch {
			this.error = 'Lookup failed';
		} finally {
			this.isSearching = false;
		}
	}
}

export const spotifyStore = new SpotifyStore();
