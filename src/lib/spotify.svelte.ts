import { goto } from '$app/navigation';
import { page } from '$app/state';
import { resolve } from '$app/paths';
import { SvelteURLSearchParams } from 'svelte/reactivity';
import { loadSpotifyPlayer, type PlaybackState, type SpotifyPlayer } from './spotify-player';

const viteClientId: unknown = import.meta.env.VITE_SPOTIFY_CLIENT_ID;
const ENV_CLIENT_ID = typeof viteClientId === 'string' ? viteClientId : '';
const SCOPE_KEY = 'rh_spotify_scope';
const PLAYBACK_SCOPES = [
	'streaming',
	'user-read-email',
	'user-read-private',
	'user-modify-playback-state'
];
const TOKEN_KEY = 'rh_spotify_token';
const EXPIRY_KEY = 'rh_spotify_expiry';
const STATE_KEY = 'rh_spotify_state';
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
	playbackUri?: string;
	spotifyUrl: string;
}

export interface SpotifyPlaylist {
	id: string;
	name: string;
	imageUrl: string | null;
	trackCount: number | null;
}

export interface SpotifyProfile {
	displayName: string;
	avatarUrl: string | null;
	followers: number;
	profileUrl: string;
}

type PlaylistData = {
	id: string;
	name: string;
	images?: { url: string }[];
	items?: { total?: number };
	tracks?: { total?: number };
};

type TrackData = {
	id: string;
	name: string;
	artists?: { name: string }[];
	album?: { name: string; images?: { url: string }[] };
	preview_url?: string | null;
	uri?: string;
	type?: string;
	is_local?: boolean;
	is_playable?: boolean;
	external_urls?: { spotify?: string };
};

type PlaylistEntry = { item?: TrackData | null; track?: TrackData | null };

function toTrack(item: TrackData): SpotifyTrack {
	return {
		id: item.id,
		name: item.name,
		artist: item.artists?.map((artist) => artist.name).join(', ') ?? '',
		album: item.album?.name ?? '',
		artworkUrl: item.album?.images?.[2]?.url ?? item.album?.images?.[0]?.url ?? null,
		previewUrl: item.preview_url ?? null,
		playbackUri:
			item.is_playable === false || item.is_local
				? undefined
				: item.uri?.startsWith('spotify:track:')
					? item.uri
					: item.type === 'track' && item.id
						? `spotify:track:${item.id}`
						: undefined,
		spotifyUrl: item.external_urls?.spotify ?? 'https://open.spotify.com'
	};
}

function playlistError(status: number, contents: boolean): string {
	if (status === 403 || (contents && status === 404)) {
		return contents
			? 'Spotify could not provide this playlist’s tracks. Open it in Spotify.'
			: 'Spotify denied playlist access. Check that your account is authorized for this Spotify app.';
	}
	if (status === 429) return 'Spotify rate limit reached. Wait a moment and try again.';
	return `Could not load ${contents ? 'playlist tracks' : 'playlists'} (Spotify returned ${status}).`;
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
	isLoadingPlaylistTracks = $state(false);
	playlistsError = $state<string | null>(null);
	playlistTracksError = $state<string | null>(null);
	private playlistTracksRequest = 0;
	error = $state<string | null>(null);
	private lastQuery = '';
	playbackStatus = $state<'idle' | 'connecting' | 'ready' | 'premium-required' | 'unavailable'>(
		'idle'
	);
	playbackMessage = $state<string | null>(null);
	nowPlaying = $state.raw<{ playback: PlaybackState; updatedAt: number } | null>(null);

	get playingUri(): string | null {
		const playback = this.nowPlaying?.playback;
		return playback && !playback.paused ? playback.track_window.current_track.uri : null;
	}
	previewFallbackUri = $state<string | null>(null);
	private requestedPlaybackUri: string | null = null;
	isStartingPlayback = $state(false);
	private playbackDeviceId: string | null = null;
	private player: SpotifyPlayer | null = null;
	private playerAttempt = 0;
	private playerTimeout: number | undefined;
	private playbackAuthorized = false;
	private previewAudio: HTMLAudioElement | null = null;

	get isConfigured(): boolean {
		return Boolean(this.clientId.trim());
	}

	get isConnected(): boolean {
		return Boolean(this.accessToken);
	}

	init(serverClientId: string) {
		if (typeof window === 'undefined') return;
		this.enabled = localStorage.getItem(ENABLED_KEY) === 'true';
		const savedClientId = localStorage.getItem(CLIENT_ID_KEY);
		this.clientId = (serverClientId || savedClientId || ENV_CLIENT_ID).trim();
		const savedToken = localStorage.getItem(TOKEN_KEY);
		const savedExpiry = Number(localStorage.getItem(EXPIRY_KEY) ?? '0');
		if (savedToken && Date.now() < savedExpiry) {
			this.accessToken = savedToken;
			this.setPlaybackScopes(localStorage.getItem(SCOPE_KEY) ?? '');
		} else {
			localStorage.removeItem(TOKEN_KEY);
			localStorage.removeItem(SCOPE_KEY);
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
			this.disconnectPlayer();
			this.stopPreview();
		}
		if (typeof window !== 'undefined') {
			localStorage.setItem(ENABLED_KEY, String(this.enabled));
		}
	}

	async handleCallback(): Promise<boolean> {
		if (typeof window === 'undefined') return false;
		const params = new SvelteURLSearchParams(window.location.search);
		const code = params.get('code');
		const denied = params.has('error');
		if (!code && !denied) return false;

		const verifier = sessionStorage.getItem(VERIFIER_KEY);
		const expectedState = sessionStorage.getItem(STATE_KEY);
		const matchesState = expectedState && params.get('state') === expectedState;
		const activeClientId = this.clientId.trim();
		sessionStorage.removeItem(VERIFIER_KEY);
		sessionStorage.removeItem(STATE_KEY);
		params.delete('code');
		params.delete('state');
		params.delete('error');
		await goto(resolve(`${page.route.id ?? '/'}?${params}${window.location.hash}`), {
			shallow: true,
			replace: true,
			state: page.state
		});

		if (!matchesState || denied || !code || !verifier || !activeClientId) {
			this.error = 'Spotify authorization did not complete. Try connecting again.';
			return false;
		}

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
			const data = (await res.json()) as {
				access_token: string;
				scope?: string;
				expires_in?: number;
			};
			this.accessToken = data.access_token;
			this.setPlaybackScopes(data.scope ?? '');
			localStorage.setItem(SCOPE_KEY, data.scope ?? '');
			localStorage.setItem(TOKEN_KEY, data.access_token);
			localStorage.setItem(EXPIRY_KEY, String(Date.now() + (data.expires_in ?? 3600) * 1000));
			this.error = null;
			return true;
		} catch {
			this.error = 'Spotify auth failed';
			return false;
		}
	}

	async login() {
		const activeClientId = this.clientId.trim();
		if (!activeClientId) {
			this.error = 'Set SPOTIFY_CLIENT_ID to connect Spotify.';
			return;
		}
		if (window.location.hostname === 'localhost') {
			this.error = 'Open the app at 127.0.0.1 and register that redirect URI in Spotify.';
			return;
		}
		this.error = null;
		const verifier = generateRandomString(64);
		const state = generateRandomString(32);
		sessionStorage.setItem(VERIFIER_KEY, verifier);
		sessionStorage.setItem(STATE_KEY, state);
		const challenge = base64urlencode(await sha256(verifier));
		const redirectUri = `${window.location.origin}${window.location.pathname}`;

		const params = new URLSearchParams({
			response_type: 'code',
			state,
			client_id: activeClientId,
			scope: [
				'playlist-read-private',
				'playlist-read-collaborative',
				'user-library-read',
				...PLAYBACK_SCOPES
			].join(' '),
			redirect_uri: redirectUri,
			code_challenge_method: 'S256',
			code_challenge: challenge,
			show_dialog: 'true'
		});
		window.location.href = `https://accounts.spotify.com/authorize?${params.toString()}`;
	}

	logout() {
		this.disconnectPlayer();
		this.playbackAuthorized = false;
		this.stopPreview();
		this.accessToken = null;
		this.track = null;
		this.playlists = [];
		this.playlistTracks = [];
		this.searchResults = [];
		this.profile = null;
		this.playlistsError = null;
		this.playlistTracksError = null;
		this.playlistTracksRequest++;
		this.isLoadingPlaylistTracks = false;
		this.lastQuery = '';
		localStorage.removeItem(TOKEN_KEY);
		localStorage.removeItem(SCOPE_KEY);
		localStorage.removeItem(EXPIRY_KEY);
	}

	private setPlaybackScopes(scope: string) {
		const granted = scope.split(' ');
		this.playbackAuthorized = PLAYBACK_SCOPES.every((permission) => granted.includes(permission));
	}

	private disconnectPlayer() {
		this.playerAttempt++;
		window.clearTimeout(this.playerTimeout);
		const player = this.player;
		this.player = null;
		player?.disconnect();
		this.playbackDeviceId = null;
		this.nowPlaying = null;
		this.previewFallbackUri = null;
		this.requestedPlaybackUri = null;
		this.isStartingPlayback = false;
		this.playbackStatus = 'idle';
		this.playbackMessage = null;
	}

	async preparePlayer() {
		const token = this.accessToken;
		if (!token || !this.enabled || this.playbackStatus !== 'idle') return;
		if (!this.playbackAuthorized) {
			this.playbackStatus = 'unavailable';
			this.playbackMessage =
				'Spotify is connected for search and playlists. Reconnect to allow playback in this browser.';
			return;
		}

		this.playbackStatus = 'connecting';
		const attempt = ++this.playerAttempt;
		const isCurrent = () => this.playerAttempt === attempt && this.accessToken === token;
		const fail = (message: string, premiumRequired = false) => {
			if (!isCurrent()) return;
			this.disconnectPlayer();
			this.playbackStatus = premiumRequired ? 'premium-required' : 'unavailable';
			this.playbackMessage = message;
		};

		try {
			const sdk = await loadSpotifyPlayer();
			if (!isCurrent()) return;
			const player = new sdk.Player({
				name: 'RadioHorizonWeb',
				getOAuthToken: (receive) => {
					if (isCurrent()) receive(token);
				}
			});
			this.player = player;
			const unavailable = () =>
				fail('The Spotify Connect player did not become ready. Reload the page and try again.');
			player.addListener('account_error', () => fail('Full songs require Spotify Premium.', true));
			player.addListener('authentication_error', () =>
				fail('Reconnect Spotify in Settings to restore browser playback.')
			);
			player.addListener('initialization_error', () =>
				fail(
					'This browser could not initialize Spotify playback. Check that protected media is allowed.'
				)
			);
			player.addListener('ready', ({ device_id }) => {
				if (!isCurrent()) return;
				window.clearTimeout(this.playerTimeout);
				this.playbackDeviceId = device_id;
				this.playbackMessage = null;
				this.playbackStatus = 'ready';
			});
			player.addListener('not_ready', ({ device_id }) => {
				if (!isCurrent() || this.playbackDeviceId !== device_id) return;
				this.playbackDeviceId = null;
				this.nowPlaying = null;
				this.playbackStatus = 'connecting';
				this.playerTimeout = window.setTimeout(unavailable, 10000);
			});
			player.addListener('player_state_changed', (state) => {
				if (isCurrent()) {
					this.nowPlaying = state?.track_window.current_track
						? { playback: state, updatedAt: Date.now() }
						: null;
				}
			});
			player.addListener('playback_error', () => {
				if (!isCurrent()) return;
				this.previewFallbackUri = this.requestedPlaybackUri;
				this.playbackMessage = 'Spotify could not play this song in the browser.';
			});
			player.addListener('autoplay_failed', () => {
				if (isCurrent())
					this.playbackMessage = 'The browser blocked Spotify playback. Press Play again.';
			});
			this.playerTimeout = window.setTimeout(unavailable, 10000);
			await player.connect();
		} catch {
			fail('The Spotify player could not load. Check whether your browser blocks Spotify scripts.');
		}
	}

	async toggleNowPlaying() {
		const player = this.player;
		const playback = this.nowPlaying?.playback;
		if (!player || !playback || this.isStartingPlayback) return;

		this.isStartingPlayback = true;
		this.playbackMessage = null;
		try {
			if (playback.paused) {
				this.stopPreview();
				await player.activateElement();
				if (this.player === player) await player.resume();
			} else {
				await player.pause();
			}
		} catch {
			if (this.player === player) this.playbackMessage = 'Spotify could not change playback.';
		} finally {
			if (this.player === player) this.isStartingPlayback = false;
		}
	}

	async playTrack(item: SpotifyTrack) {
		if (this.isStartingPlayback) return;
		if (item.previewUrl && this.previewTrack?.previewUrl === item.previewUrl) {
			this.stopPreview();
			return;
		}
		const player = this.player;
		const deviceId = this.playbackDeviceId;
		const token = this.accessToken;
		const uri = item.playbackUri;
		if (
			!player ||
			!deviceId ||
			!token ||
			!uri ||
			(item.previewUrl && uri === this.previewFallbackUri && uri !== this.playingUri)
		) {
			if (!item.previewUrl) {
				if (!uri) {
					this.playbackMessage = 'Spotify has no playable audio for this song here.';
				} else if (this.playbackStatus === 'connecting') {
					this.playbackMessage =
						'Spotify is still connecting. Try playing the song again in a moment.';
				} else {
					this.playbackMessage ??= 'Spotify playback is unavailable for this song.';
				}
				return;
			}
			if (this.playingUri && player) {
				try {
					await player.pause();
				} catch {
					this.playbackMessage = 'Spotify playback could not be paused.';
					return;
				}
				if (this.player !== player) return;
			}
			this.playPreview(item);
			return;
		}

		this.isStartingPlayback = true;
		this.playbackMessage = null;
		this.stopPreview();
		try {
			if (this.playingUri === uri) {
				await player.pause();
				return;
			}
			this.requestedPlaybackUri = uri;
			this.previewFallbackUri = null;
			await player.activateElement();
			if (this.player !== player) return;
			const headers = { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' };
			const play = () =>
				fetch(
					`https://api.spotify.com/v1/me/player/play?device_id=${encodeURIComponent(deviceId)}`,
					{
						method: 'PUT',
						headers,
						body: JSON.stringify({ uris: [uri] })
					}
				);

			let res = await play();
			if (res.status === 404 && this.player === player && this.playbackDeviceId === deviceId) {
				const transfer = await fetch('https://api.spotify.com/v1/me/player', {
					method: 'PUT',
					headers,
					body: JSON.stringify({ device_ids: [deviceId], play: false })
				});
				if (this.player !== player || this.playbackDeviceId !== deviceId) return;
				res = transfer.ok ? await play() : transfer;
			}
			if (this.player !== player || res.ok) return;
			if (res.status === 401) {
				this.disconnectPlayer();
				this.playbackStatus = 'unavailable';
				this.playbackMessage = 'Your Spotify session expired. Reconnect Spotify in Settings.';
				this.playPreview(item);
				return;
			}

			if (res.status === 403) {
				this.previewFallbackUri = uri;
				this.playbackMessage =
					'Spotify denied playback (403). Check that this account is authorized for the app and reconnect in Settings.';
			} else if (res.status === 404) {
				this.playbackMessage =
					'Spotify could not find the browser player (404). Reload the page and try again.';
			} else if (res.status === 429) {
				this.playbackMessage = 'Spotify rate limit reached. Wait a moment and try again.';
			} else {
				this.playbackMessage = `Spotify could not start playback (HTTP ${res.status}).`;
			}
		} catch {
			if (this.player === player) {
				this.playbackMessage = 'Spotify could not play this song in the browser.';
				if (uri !== this.playingUri) {
					this.previewFallbackUri = uri;
					if (item.previewUrl && !this.playingUri) this.playPreview(item);
				}
			}
		} finally {
			if (this.player === player) this.isStartingPlayback = false;
		}
	}

	playPreview(item: SpotifyTrack) {
		if (!item.previewUrl) return;
		if (this.previewTrack?.id && this.previewTrack.id === item.id) {
			this.stopPreview();
			return;
		}
		this.stopPreview();
		this.previewTrack = item;
		const audio = new Audio(item.previewUrl);
		this.previewAudio = audio;
		audio.volume = 0.8;
		audio.onended = () => {
			if (this.previewAudio === audio) this.stopPreview();
		};
		const onError = () => {
			if (this.previewAudio !== audio) return;
			this.stopPreview();
			this.playbackMessage = 'The Spotify preview could not play.';
		};
		audio.onerror = onError;
		void audio.play().catch(onError);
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
				this.error = `Spotify profile error (${res.status})`;
				return;
			}
			const data = (await res.json()) as {
				display_name?: string | null;
				id?: string;
				images?: { url: string }[];
				followers?: { total: number };
				external_urls?: { spotify: string };
			};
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

	private async fetchPlaylistPages<T>(
		path: string,
		token: string,
		isCurrent: () => boolean,
		contents = false
	): Promise<T[] | null> {
		let next: string | null = `https://api.spotify.com/v1/${path}`;
		const items: T[] = [];
		while (next && isCurrent()) {
			if (new URL(next).origin !== 'https://api.spotify.com') {
				throw new Error('Spotify returned an invalid pagination URL.');
			}
			const res = await fetch(next, { headers: { Authorization: `Bearer ${token}` } });
			if (!isCurrent()) return null;
			if (res.status === 401) {
				this.logout();
				this.error = 'Your Spotify session expired. Reconnect in Settings.';
				return null;
			}
			if (!res.ok) throw new Error(playlistError(res.status, contents));
			const data = (await res.json()) as { items: T[]; next: string | null };
			items.push(...data.items);
			next = data.next;
		}
		return isCurrent() ? items : null;
	}

	async fetchPlaylists() {
		const token = this.accessToken;
		if (!token || this.isLoadingPlaylists) return;
		const isCurrent = () => this.accessToken === token;
		this.isLoadingPlaylists = true;
		this.playlistsError = null;
		try {
			const items = await this.fetchPlaylistPages<PlaylistData | null>(
				'me/playlists?limit=50',
				token,
				isCurrent
			);
			if (!items || !isCurrent()) return;
			this.playlists = items
				.filter((item): item is PlaylistData => Boolean(item?.id))
				.map((item) => ({
					id: item.id,
					name: item.name,
					imageUrl: item.images?.[0]?.url ?? null,
					trackCount: item.items?.total ?? item.tracks?.total ?? null
				}));
		} catch (error) {
			if (isCurrent()) {
				this.playlistsError =
					error instanceof TypeError
						? 'Could not reach Spotify. Try again.'
						: error instanceof Error
							? error.message
							: 'Could not load playlists.';
			}
		} finally {
			this.isLoadingPlaylists = false;
		}
	}

	async fetchPlaylistTracks(playlistId: string) {
		const token = this.accessToken;
		if (!token) return;
		const request = ++this.playlistTracksRequest;
		const isCurrent = () => this.accessToken === token && this.playlistTracksRequest === request;
		this.isLoadingPlaylistTracks = true;
		this.playlistTracks = [];
		this.playlistTracksError = null;
		try {
			const entries = await this.fetchPlaylistPages<PlaylistEntry>(
				`playlists/${encodeURIComponent(playlistId)}/items`,
				token,
				isCurrent,
				true
			);
			if (!entries || !isCurrent()) return;
			this.playlistTracks = entries.flatMap((entry) => {
				const item = entry?.item ?? entry?.track;
				return item ? [toTrack(item)] : [];
			});
		} catch (error) {
			if (isCurrent()) {
				this.playlistTracksError =
					error instanceof TypeError
						? 'Could not reach Spotify. Try again.'
						: error instanceof Error
							? error.message
							: 'Could not load playlist tracks.';
			}
		} finally {
			if (isCurrent()) this.isLoadingPlaylistTracks = false;
		}
	}

	async searchTracks(query: string, signal: AbortSignal) {
		const trimmed = query.trim();
		const token = this.accessToken;
		if (!trimmed || !token) {
			this.searchResults = [];
			return;
		}
		const isCurrent = () => !signal.aborted && this.accessToken === token;
		try {
			const res = await fetch(
				`https://api.spotify.com/v1/search?q=${encodeURIComponent(trimmed)}&type=track&limit=10`,
				{
					headers: { Authorization: `Bearer ${token}` },
					signal
				}
			);
			if (!isCurrent()) return;
			if (res.status === 401) {
				this.logout();
				return;
			}
			if (!res.ok) {
				this.error = `Spotify search error (${res.status})`;
				return;
			}
			const data = (await res.json()) as { tracks?: { items?: TrackData[] } };
			if (isCurrent()) this.searchResults = (data?.tracks?.items ?? []).map(toTrack);
		} catch {
			if (isCurrent()) this.error = 'Could not reach Spotify search.';
		}
	}

	async fetchIcyTitle(streamUrl: string, signal: AbortSignal): Promise<string | null> {
		try {
			const res = await fetch(`/api/icy?url=${encodeURIComponent(streamUrl)}`, { signal });
			if (!res.ok) return null;
			const data = (await res.json()) as { title?: string | null };
			return data?.title ?? null;
		} catch {
			return null;
		}
	}

	async searchTrack(query: string, signal: AbortSignal) {
		const trimmed = query.trim();
		const token = this.accessToken;
		if (!trimmed || !token || trimmed === this.lastQuery || signal.aborted) return;
		const isCurrent = () => !signal.aborted && this.accessToken === token;
		this.isSearching = true;
		this.error = null;

		try {
			const res = await fetch(
				`https://api.spotify.com/v1/search?q=${encodeURIComponent(trimmed)}&type=track&limit=1`,
				{
					headers: { Authorization: `Bearer ${token}` },
					signal
				}
			);
			if (!isCurrent()) return;
			if (res.status === 401) {
				this.logout();
				return;
			}
			if (!res.ok) throw new Error('Search failed');
			const data = (await res.json()) as { tracks?: { items?: TrackData[] } };
			if (!isCurrent()) return;
			this.lastQuery = trimmed;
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
			if (isCurrent()) this.error = 'Lookup failed';
		} finally {
			if (isCurrent()) this.isSearching = false;
		}
	}
}

export const spotifyStore = new SpotifyStore();
