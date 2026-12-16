import { page } from '$app/state';

const ENV_CLIENT_ID = import.meta.env.VITE_SPOTIFY_CLIENT_ID ?? '';
const TOKEN_KEY = 'rh_spotify_token';
const EXPIRY_KEY = 'rh_spotify_expiry';
const VERIFIER_KEY = 'rh_spotify_verifier';
const ENABLED_KEY = 'rh_spotify_enabled';
const CLIENT_ID_KEY = 'rh_spotify_client_id';

export interface SpotifyTrack {
	id?: string;
	name: string;
	artist: string;
	album: string;
	artworkUrl: string | null;
	previewUrl?: string | null;
	spotifyUrl: string;
}

export interface SpotifyPlaylist {
	id: string;
	name: string;
	imageUrl: string | null;
	trackCount: number;
}

export interface SpotifyProfile {
	displayName: string;
	avatarUrl: string | null;
	followers: number;
	profileUrl: string;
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
	playlists = $state<SpotifyPlaylist[]>([]);
	playlistTracks = $state<SpotifyTrack[]>([]);
	searchResults = $state<SpotifyTrack[]>([]);
	previewTrack = $state<SpotifyTrack | null>(null);
	profile = $state<SpotifyProfile | null>(null);
	isSearching = $state(false);
	isLoadingPlaylists = $state(false);
	error = $state<string | null>(null);
	private lastQuery = '';
	private previewAudio: HTMLAudioElement | null = null;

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
		if (!this.enabled) {
			this.stopPreview();
		}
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
			scope: 'playlist-read-private playlist-read-collaborative user-library-read',
			redirect_uri: redirectUri,
			code_challenge_method: 'S256',
			code_challenge: challenge,
			show_dialog: 'true'
		});
		window.location.href = `https://accounts.spotify.com/authorize?${params.toString()}`;
	}

	logout() {
		this.stopPreview();
		this.accessToken = null;
		this.track = null;
		this.playlists = [];
		this.playlistTracks = [];
		this.searchResults = [];
		this.profile = null;
		this.lastQuery = '';
		localStorage.removeItem(TOKEN_KEY);
		localStorage.removeItem(EXPIRY_KEY);
	}

	playPreview(item: SpotifyTrack) {
		if (!item.previewUrl) return;
		if (this.previewTrack?.id && this.previewTrack.id === item.id) {
			this.stopPreview();
			return;
		}
		this.stopPreview();
		this.previewTrack = item;
		this.previewAudio = new Audio(item.previewUrl);
		this.previewAudio.volume = 0.8;
		this.previewAudio.onended = () => {
			this.previewTrack = null;
			this.previewAudio = null;
		};
		void this.previewAudio.play().catch(() => {
			this.previewTrack = null;
			this.previewAudio = null;
		});
	}

	stopPreview() {
		if (this.previewAudio) {
			this.previewAudio.pause();
			this.previewAudio = null;
		}
		this.previewTrack = null;
	}

	async fetchProfile() {
		if (!this.accessToken || this.profile) return;
		try {
			const res = await fetch('https://api.spotify.com/v1/me', {
				headers: { Authorization: `Bearer ${this.accessToken}` }
			});
			if (res.status === 401) {
				this.logout();
				return;
			}
			if (!res.ok) {
				this.error = `Playlists error (${res.status})`;
				return;
			}
			const data = await res.json();
			this.profile = {
				displayName: data.display_name || data.id || 'Spotify User',
				avatarUrl: data.images?.[0]?.url ?? null,
				followers: data.followers?.total ?? 0,
				profileUrl: data.external_urls?.spotify ?? 'https://open.spotify.com'
			};
		} catch {
			// Ignore profile fetch errors
		}
	}

	async fetchPlaylists() {
		if (!this.accessToken) return;
		this.isLoadingPlaylists = true;
		try {
			const res = await fetch('https://api.spotify.com/v1/me/playlists?limit=20', {
				headers: { Authorization: `Bearer ${this.accessToken}` }
			});
			if (res.status === 401) {
				this.logout();
				return;
			}
			if (!res.ok) {
				this.error = `Playlists error (${res.status})`;
				return;
			}
			const data = await res.json();
			this.playlists = (data?.items ?? []).map(
				(p: { id: string; name: string; images?: { url: string }[]; tracks?: { total: number } }) => ({
					id: p.id,
					name: p.name,
					imageUrl: p.images?.[0]?.url ?? null,
					trackCount: p.tracks?.total ?? 0
				})
			);
		} finally {
			this.isLoadingPlaylists = false;
		}
	}

	async fetchPlaylistTracks(playlistId: string) {
		if (!this.accessToken) return;
		this.isLoadingPlaylists = true;
		try {
			const res = await fetch(`https://api.spotify.com/v1/playlists/${playlistId}/tracks?limit=30`, {
				headers: { Authorization: `Bearer ${this.accessToken}` }
			});
			if (!res.ok) {
				this.error = `Playlists error (${res.status})`;
				return;
			}
			const data = await res.json();
			this.playlistTracks = (data?.items ?? [])
				.map((entry: { track?: any }) => entry.track)
				.filter(Boolean)
				.map((item: any) => ({
					id: item.id,
					name: item.name,
					artist: item.artists?.map((a: { name: string }) => a.name).join(', ') ?? '',
					album: item.album?.name ?? '',
					artworkUrl: item.album?.images?.[2]?.url ?? item.album?.images?.[0]?.url ?? null,
					previewUrl: item.preview_url ?? null,
					spotifyUrl: item.external_urls?.spotify ?? 'https://open.spotify.com'
				}));
		} finally {
			this.isLoadingPlaylists = false;
		}
	}

	async searchTracks(query: string) {
		const trimmed = query.trim();
		if (!trimmed || !this.accessToken) {
			this.searchResults = [];
			return;
		}
		this.isSearching = true;
		try {
			const res = await fetch(
				`https://api.spotify.com/v1/search?q=${encodeURIComponent(trimmed)}&type=track&limit=12`,
				{
					headers: { Authorization: `Bearer ${this.accessToken}` }
				}
			);
			if (res.status === 401) {
				this.logout();
				return;
			}
			if (!res.ok) {
				this.error = `Playlists error (${res.status})`;
				return;
			}
			const data = await res.json();
			this.searchResults = (data?.tracks?.items ?? []).map((item: any) => ({
				id: item.id,
				name: item.name,
				artist: item.artists?.map((a: { name: string }) => a.name).join(', ') ?? '',
				album: item.album?.name ?? '',
				artworkUrl: item.album?.images?.[2]?.url ?? item.album?.images?.[0]?.url ?? null,
				previewUrl: item.preview_url ?? null,
				spotifyUrl: item.external_urls?.spotify ?? 'https://open.spotify.com'
			}));
		} finally {
			this.isSearching = false;
		}
	}

	async fetchIcyTitle(streamUrl: string): Promise<string | null> {
		try {
			const res = await fetch(`/api/icy?url=${encodeURIComponent(streamUrl)}`);
			if (!res.ok) return null;
			const data = await res.json();
			return data?.title ?? null;
		} catch {
			return null;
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
