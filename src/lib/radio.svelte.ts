import type { ActiveTab, AppSettings, GlobeVisualMode, RadioStation } from './types';

const SETTINGS_KEY = 'radio_horizon_settings';
const WISHLIST_KEY = 'radio_horizon_wishlist';
const HISTORY_KEY = 'radio_horizon_history';

const DEFAULT_SETTINGS: AppSettings = {
	globeMode: 'high_fidelity',
	preferredLanguages: [],
	preferredCountries: []
};

export const AVAILABLE_LANGUAGES = [
	'Malayalam',
	'English',
	'Hindi',
	'Tamil',
	'Spanish',
	'French',
	'Arabic',
	'Mandarin'
];

export const AVAILABLE_COUNTRIES = [
	'India',
	'USA',
	'UK',
	'Germany',
	'France',
	'Japan',
	'Brazil',
	'UAE'
];

const COUNTRY_NAME_MAP: Record<string, string> = {
	USA: 'United States',
	UK: 'United Kingdom',
	UAE: 'United Arab Emirates'
};

export function getGlobeNodeLimit(mode: GlobeVisualMode): number {
	switch (mode) {
		case 'performance':
			return 600;
		case 'balanced':
			return 1200;
		case 'high_fidelity':
		default:
			return 2400;
	}
}

function loadFromStorage<T>(key: string, fallback: T): T {
	if (typeof window === 'undefined') return fallback;
	try {
		const raw = localStorage.getItem(key);
		return raw ? (JSON.parse(raw) as T) : fallback;
	} catch {
		return fallback;
	}
}

function saveToStorage<T>(key: string, value: T): void {
	if (typeof window === 'undefined') return;
	try {
		localStorage.setItem(key, JSON.stringify(value));
	} catch {
		// ignore storage quota errors
	}
}

class RadioStore {
	activeTab = $state<ActiveTab>('home');
	stations = $state<RadioStation[]>([]);
	isLoadingStations = $state<boolean>(false);
	stationsError = $state<string | null>(null);

	currentStation = $state<RadioStation | null>(null);
	isPlaying = $state<boolean>(false);
	isBuffering = $state<boolean>(false);
	playbackError = $state<string | null>(null);

	settings = $state<AppSettings>(loadFromStorage(SETTINGS_KEY, DEFAULT_SETTINGS));
	wishlist = $state<RadioStation[]>(loadFromStorage(WISHLIST_KEY, []));
	history = $state<RadioStation[]>(loadFromStorage(HISTORY_KEY, []));

	private audio: HTMLAudioElement | null = null;

	private ensureAudio(): HTMLAudioElement | null {
		if (typeof window === 'undefined') return null;
		if (!this.audio) {
			this.audio = new Audio();
			this.audio.crossOrigin = 'anonymous';
			this.audio.addEventListener('playing', () => {
				this.isPlaying = true;
				this.isBuffering = false;
				this.playbackError = null;
			});
			this.audio.addEventListener('pause', () => {
				this.isPlaying = false;
				this.isBuffering = false;
			});
			this.audio.addEventListener('waiting', () => {
				this.isBuffering = true;
			});
			this.audio.addEventListener('error', () => {
				this.isPlaying = false;
				this.isBuffering = false;
				this.playbackError = 'Stream unavailable';
			});
		}
		return this.audio;
	}

	async fetchStations(): Promise<void> {
		this.isLoadingStations = true;
		this.stationsError = null;
		const limit = getGlobeNodeLimit(this.settings.globeMode);

		const mirrors = [
			'https://de1.api.radio-browser.info',
			'https://at1.api.radio-browser.info',
			'https://nl1.api.radio-browser.info'
		];

		for (const base of mirrors) {
			try {
				const url = `${base}/json/stations/search?has_geo_info=true&limit=${limit}&order=clickcount&reverse=true&hidebroken=true`;
				const res = await fetch(url);
				if (!res.ok) continue;
				const data = (await res.json()) as RadioStation[];
				this.stations = data.filter(
					(s) =>
						s.geo_lat !== null &&
						s.geo_long !== null &&
						(s.url_resolved || s.url) &&
						s.name?.trim().length > 0
				);
				this.isLoadingStations = false;
				return;
			} catch {
				// try next mirror
			}
		}

		this.stationsError = 'Unable to load radio signals';
		this.isLoadingStations = false;
	}

	playStation(station: RadioStation): void {
		const audio = this.ensureAudio();
		if (!audio) return;

		if (this.currentStation?.stationuuid === station.stationuuid) {
			this.togglePlay();
			return;
		}

		this.currentStation = station;
		this.isBuffering = true;
		this.isPlaying = false;
		this.playbackError = null;

		const streamUrl = station.url_resolved || station.url;
		audio.src = streamUrl;
		audio.play().catch(() => {
			this.isBuffering = false;
			this.isPlaying = false;
			this.playbackError = 'Playback blocked or stream offline';
		});

		this.addToHistory(station);
	}

	togglePlay(): void {
		const audio = this.ensureAudio();
		if (!audio || !this.currentStation) return;

		if (this.isPlaying || this.isBuffering) {
			audio.pause();
			this.isPlaying = false;
			this.isBuffering = false;
		} else {
			this.isBuffering = true;
			audio.play().catch(() => {
				this.isBuffering = false;
				this.playbackError = 'Unable to resume stream';
			});
		}
	}

	stopPlayback(): void {
		if (this.audio) {
			this.audio.pause();
			this.audio.src = '';
		}
		this.currentStation = null;
		this.isPlaying = false;
		this.isBuffering = false;
		this.playbackError = null;
	}

	isWishlisted(stationuuid: string): boolean {
		return this.wishlist.some((s) => s.stationuuid === stationuuid);
	}

	toggleWishlist(station: RadioStation): void {
		if (this.isWishlisted(station.stationuuid)) {
			this.wishlist = this.wishlist.filter((s) => s.stationuuid !== station.stationuuid);
		} else {
			this.wishlist = [station, ...this.wishlist];
		}
		saveToStorage(WISHLIST_KEY, this.wishlist);
	}

	private addToHistory(station: RadioStation): void {
		const filtered = this.history.filter((s) => s.stationuuid !== station.stationuuid);
		this.history = [station, ...filtered].slice(0, 50);
		saveToStorage(HISTORY_KEY, this.history);
	}

	setGlobeMode(mode: GlobeVisualMode): void {
		this.settings = { ...this.settings, globeMode: mode };
		saveToStorage(SETTINGS_KEY, this.settings);
		this.fetchStations();
	}

	togglePreferredLanguage(lang: string): void {
		const exists = this.settings.preferredLanguages.includes(lang);
		const preferredLanguages = exists
			? this.settings.preferredLanguages.filter((l) => l !== lang)
			: [...this.settings.preferredLanguages, lang];
		this.settings = { ...this.settings, preferredLanguages };
		saveToStorage(SETTINGS_KEY, this.settings);
	}

	togglePreferredCountry(country: string): void {
		const exists = this.settings.preferredCountries.includes(country);
		const preferredCountries = exists
			? this.settings.preferredCountries.filter((c) => c !== country)
			: [...this.settings.preferredCountries, country];
		this.settings = { ...this.settings, preferredCountries };
		saveToStorage(SETTINGS_KEY, this.settings);
	}

	clearWishlist(): void {
		this.wishlist = [];
		saveToStorage(WISHLIST_KEY, []);
	}

	clearHistory(): void {
		this.history = [];
		saveToStorage(HISTORY_KEY, []);
	}

	resetAllData(): void {
		this.clearWishlist();
		this.clearHistory();
		this.settings = { ...DEFAULT_SETTINGS };
		saveToStorage(SETTINGS_KEY, this.settings);
		this.fetchStations();
	}

	matchesPreferences(station: RadioStation): boolean {
		const { preferredLanguages, preferredCountries } = this.settings;
		if (preferredLanguages.length > 0) {
			const stationLang = (station.language || '').toLowerCase();
			const langMatch = preferredLanguages.some((l) => stationLang.includes(l.toLowerCase()));
			if (!langMatch) return false;
		}
		if (preferredCountries.length > 0) {
			const stationCountry = (station.country || '').toLowerCase();
			const countryMatch = preferredCountries.some((c) => {
				const mapped = (COUNTRY_NAME_MAP[c] || c).toLowerCase();
				return stationCountry.includes(mapped) || stationCountry.includes(c.toLowerCase());
			});
			if (!countryMatch) return false;
		}
		return true;
	}
}

export const radioStore = new RadioStore();
