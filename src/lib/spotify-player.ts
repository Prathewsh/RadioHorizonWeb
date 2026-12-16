type PlaybackState = {
	paused: boolean;
	position: number;
	duration: number;
	track_window: {
		current_track: {
			uri: string;
			name: string;
			album: { name: string; images: { url: string }[] };
			artists: { name: string }[];
		};
	};
};

type PlayerEvents = {
	ready: { device_id: string };
	not_ready: { device_id: string };
	player_state_changed: PlaybackState | null;
	account_error: unknown;
	authentication_error: unknown;
	initialization_error: unknown;
	playback_error: unknown;
	autoplay_failed: unknown;
};

interface SpotifyPlayer {
	addListener<K extends keyof PlayerEvents>(
		event: K,
		handler: (data: PlayerEvents[K]) => void
	): void;
	connect(): Promise<boolean>;
	disconnect(): void;
	activateElement(): Promise<void>;
	pause(): Promise<void>;
	resume(): Promise<void>;
}

interface SpotifySdk {
	Player: new (options: {
		name: string;
		getOAuthToken: (receive: (token: string) => void) => void;
	}) => SpotifyPlayer;
}

type SpotifyWindow = Window & {
	Spotify?: SpotifySdk;
	onSpotifyWebPlaybackSDKReady?: () => void;
};

let sdkPromise: Promise<SpotifySdk> | undefined;

export function loadSpotifyPlayer(): Promise<SpotifySdk> {
	const host: SpotifyWindow = window;
	if (host.Spotify) return Promise.resolve(host.Spotify);
	if (sdkPromise) return sdkPromise;

	sdkPromise = new Promise<SpotifySdk>((resolve, reject) => {
		const script = document.createElement('script');
		const timeout = window.setTimeout(fail, 10000);

		function cleanup() {
			window.clearTimeout(timeout);
			delete host.onSpotifyWebPlaybackSDKReady;
		}

		function fail() {
			cleanup();
			script.remove();
			reject(new Error('Spotify player script could not load.'));
		}

		host.onSpotifyWebPlaybackSDKReady = () => {
			if (!host.Spotify) {
				fail();
				return;
			}
			cleanup();
			resolve(host.Spotify);
		};
		script.src = 'https://sdk.scdn.co/spotify-player.js';
		script.async = true;
		script.onerror = fail;
		document.head.append(script);
	}).catch((error) => {
		sdkPromise = undefined;
		throw error;
	});

	return sdkPromise;
}

export type { PlaybackState, SpotifyPlayer };
