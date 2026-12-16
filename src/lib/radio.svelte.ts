/* eslint-disable svelte/prefer-svelte-reactivity -- Query parameters and maps here are temporary request data. */
import type {
	ActiveTab,
	AppSettings,
	EqPreset,
	GlobeVisualMode,
	ListeningStats,
	RadioStation
} from './types';

const SETTINGS_KEY = 'radio_horizon_settings';
const WISHLIST_KEY = 'radio_horizon_wishlist';
const HISTORY_KEY = 'radio_horizon_history';
const CUSTOM_STATIONS_KEY = 'radio_horizon_custom_stations';
const STATS_KEY = 'radio_horizon_stats';
const VOLUME_KEY = 'radio_horizon_volume';
const EQ_KEY = 'radio_horizon_eq';
const SIGNALS_PAGE_SIZE = 100;
const GLOBE_PAGE_SIZE = 1200;
const RADIO_BROWSER_MIRRORS = [
	'https://de1.api.radio-browser.info',
	'https://de2.api.radio-browser.info',
	'https://all.api.radio-browser.info'
];

export async function fetchSignalsPage(
	offset: number,
	filters = new URLSearchParams(),
	signal?: AbortSignal
): Promise<{ stations: RadioStation[]; nextOffset: number | null }> {
	const query = new URLSearchParams(filters);
	if (!query.has('order')) query.set('order', 'name');
	if (!query.has('hidebroken')) query.set('hidebroken', 'false');
	query.set('limit', String(SIGNALS_PAGE_SIZE));
	query.set('offset', String(offset));
	const path = filters.size ? '/search' : '';

	for (const base of RADIO_BROWSER_MIRRORS) {
		signal?.throwIfAborted();
		try {
			const timeout = AbortSignal.timeout(12_000);
			const response = await fetch(`${base}/json/stations${path}?${query}`, {
				signal: signal ? AbortSignal.any([signal, timeout]) : timeout
			});
			if (!response.ok) continue;
			const page = (await response.json()) as RadioStation[];
			if (!Array.isArray(page)) continue;
			return {
				stations: page.filter(hasStationName),
				nextOffset: page.length === SIGNALS_PAGE_SIZE ? offset + page.length : null
			};
		} catch {
			signal?.throwIfAborted();
			// Try the next mirror.
		}
	}
	throw new Error('Unable to load radio signals');
}

function hasStationName(station: RadioStation): boolean {
	return Boolean(station.name?.replace(/[\s\p{Cf}]/gu, ''));
}

export function appendUniqueStations(
	current: RadioStation[],
	incoming: RadioStation[]
): RadioStation[] {
	const stations = new Map(current.map((station) => [station.stationuuid, station]));
	for (const station of incoming) {
		if (!stations.has(station.stationuuid)) stations.set(station.stationuuid, station);
	}
	return [...stations.values()];
}

/* eslint-enable svelte/prefer-svelte-reactivity */

const DEFAULT_SETTINGS: AppSettings = {
	globeMode: 'performance',
	globeGlow: false,
	preferredLanguages: [],
	preferredCountries: [],
	hopMode: false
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

export const COUNTRY_LOCATIONS: Record<string, { code: string; lat: number; lng: number }> = {
	India: { code: 'IN', lat: 20, lng: 78 },
	USA: { code: 'US', lat: 39, lng: -98 },
	UK: { code: 'GB', lat: 54, lng: -3 },
	Germany: { code: 'DE', lat: 51, lng: 10 },
	France: { code: 'FR', lat: 46, lng: 2 },
	Japan: { code: 'JP', lat: 36, lng: 138 },
	Brazil: { code: 'BR', lat: -10, lng: -53 },
	UAE: { code: 'AE', lat: 24, lng: 54 }
};

export const AVAILABLE_COUNTRIES = Object.keys(COUNTRY_LOCATIONS);

const COUNTRY_NAME_MAP: Record<string, string> = {
	USA: 'United States',
	UK: 'United Kingdom',
	UAE: 'United Arab Emirates'
};

export function matchesCountry(station: RadioStation, country: string): boolean {
	const code = COUNTRY_LOCATIONS[country]?.code;
	if (code && station.countrycode) return station.countrycode.toUpperCase() === code;
	const name = station.country?.trim().toLowerCase() ?? '';
	return (
		name === country.toLowerCase() ||
		name.includes((COUNTRY_NAME_MAP[country] ?? country).toLowerCase())
	);
}

export function applyStationPreferences(
	filters: URLSearchParams,
	country: string,
	language: string
): void {
	const code = COUNTRY_LOCATIONS[country]?.code;
	if (code) {
		filters.set('countrycode', code);
	} else if (country) {
		filters.set('country', country);
		filters.set('countryExact', 'true');
	}
	if (language) filters.set('language', language.toLowerCase());
}

export function getGlobeNodeLimit(mode: GlobeVisualMode): number | null {
	switch (mode) {
		case 'performance':
			return 600;
		case 'balanced':
			return 1200;
		case 'high_fidelity':
		default:
			return null;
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
	stations = $state.raw<RadioStation[]>([]);
	isLoadingStations = $state<boolean>(false);
	stationsError = $state<string | null>(null);
	directoryStations = $state.raw<RadioStation[]>([]);
	isLoadingDirectory = $state(false);
	directoryError = $state<string | null>(null);
	directoryHasMore = $state(true);

	private directoryOffset = 0;
	private globeRequest: AbortController | null = null;

	currentStation = $state<RadioStation | null>(null);
	stationWeather = $state<{ temp: number; label: string; timezone: string } | null>(null);
	isPlaying = $state<boolean>(false);
	isBuffering = $state<boolean>(false);
	playbackError = $state<string | null>(null);

	settings = $state<AppSettings>(loadFromStorage(SETTINGS_KEY, DEFAULT_SETTINGS));
	wishlist = $state<RadioStation[]>(loadFromStorage(WISHLIST_KEY, []));
	history = $state<RadioStation[]>(loadFromStorage(HISTORY_KEY, []));
	customStations = $state<RadioStation[]>(loadFromStorage(CUSTOM_STATIONS_KEY, []));
	stats = $state<ListeningStats>(
		loadFromStorage(STATS_KEY, { totalSeconds: 0, countrySeconds: {}, genreSeconds: {} })
	);
	volume = $state<number>(loadFromStorage(VOLUME_KEY, 0.85));
	muted = $state<boolean>(false);
	eqPreset = $state<EqPreset>(loadFromStorage(EQ_KEY, 'flat'));
	isRecording = $state<boolean>(false);
	isSavingRecording = $state(false);
	recordingError = $state<string | null>(null);
	recordingSeconds = $state<number>(0);

	private audio: HTMLAudioElement | null = null;
	private audioContext: AudioContext | null = null;
	private analyser: AnalyserNode | null = null;
	private lowFilter: BiquadFilterNode | null = null;
	private midFilter: BiquadFilterNode | null = null;
	private recordDest: MediaStreamAudioDestinationNode | null = null;
	private mediaRecorder: MediaRecorder | null = null;
	private recordTimer: ReturnType<typeof setInterval> | null = null;
	private statsTimer: ReturnType<typeof setInterval> | null = null;
	private statsTickCount = 0;

	getAudioAnalyser(): AnalyserNode | null {
		return this.analyser;
	}

	private prepareAudioAnalyser(audio: HTMLAudioElement): void {
		if (typeof AudioContext === 'undefined') return;
		if (!this.audioContext) {
			try {
				const context = new AudioContext();
				const analyser = context.createAnalyser();
				analyser.fftSize = 2048;
				analyser.smoothingTimeConstant = 0.75;
				const source = context.createMediaElementSource(audio);
				const lowFilter = context.createBiquadFilter();
				lowFilter.type = 'lowshelf';
				lowFilter.frequency.value = 140;

				const midFilter = context.createBiquadFilter();
				midFilter.type = 'peaking';
				midFilter.frequency.value = 1800;
				midFilter.Q.value = 1.0;

				source.connect(lowFilter);
				lowFilter.connect(midFilter);
				midFilter.connect(context.destination);
				midFilter.connect(analyser);
				const recordDest = context.createMediaStreamDestination();
				midFilter.connect(recordDest);

				this.audioContext = context;
				this.analyser = analyser;
				this.lowFilter = lowFilter;
				this.midFilter = midFilter;
				this.recordDest = recordDest;
				this.applyEqToFilters(this.eqPreset);
			} catch {
				return;
			}
		}
		if (this.audioContext.state !== 'running') {
			void this.audioContext.resume().catch(() => {});
		}
	}

	private ensureAudio(): HTMLAudioElement | null {
		if (typeof window === 'undefined') return null;
		if (!this.audio) {
			this.audio = new Audio();
			this.audio.crossOrigin = 'anonymous';
			this.audio.volume = this.muted ? 0 : this.volume;
			this.startStatsTracker();
			this.audio.addEventListener('playing', () => {
				this.isPlaying = true;
				this.isBuffering = false;
				this.playbackError = null;
			});
			this.audio.addEventListener('pause', () => {
				this.stopRecording();
				this.isPlaying = false;
				this.isBuffering = false;
			});
			this.audio.addEventListener('ended', () => {
				this.stopRecording();
				this.isPlaying = false;
				this.isBuffering = false;
			});
			this.audio.addEventListener('waiting', () => {
				this.isBuffering = true;
			});
			this.audio.addEventListener('error', () => {
				this.stopRecording();
				this.isPlaying = false;
				this.isBuffering = false;
				this.playbackError = 'Stream unavailable';
			});
		}
		return this.audio;
	}

	async fetchStations(): Promise<void> {
		this.globeRequest?.abort();
		const request = new AbortController();
		this.globeRequest = request;
		this.isLoadingStations = true;
		this.stationsError = null;
		const limit = getGlobeNodeLimit(this.settings.globeMode);
		const pageSize = limit ?? GLOBE_PAGE_SIZE;
		const sort =
			limit === null
				? 'order=name&hidebroken=false'
				: 'order=clickcount&reverse=true&hidebroken=true';

		try {
			for (const base of RADIO_BROWSER_MIRRORS) {
				try {
					// eslint-disable-next-line svelte/prefer-svelte-reactivity -- Temporary deduplication before publishing the globe data.
					const mapped = new Map<string, RadioStation>();
					for (let offset = 0; ; offset += pageSize) {
						const url = `${base}/json/stations/search?has_geo_info=true&${sort}&limit=${pageSize}&offset=${offset}`;
						const res = await fetch(url, {
							signal: AbortSignal.any([request.signal, AbortSignal.timeout(8_000)])
						});
						if (!res.ok) throw new Error('Station request failed');
						const page = (await res.json()) as RadioStation[];
						if (request.signal.aborted) return;

						for (const station of page) {
							const { geo_lat: lat, geo_long: lng } = station;
							if (lat === null || lng === null || !Number.isFinite(lat) || !Number.isFinite(lng)) {
								continue;
							}
							if (Math.abs(lat) > 90 || Math.abs(lng) > 180) continue;
							if (
								!hasStationName(station) ||
								(limit !== null && !(station.url_resolved || station.url))
							) {
								continue;
							}
							mapped.set(station.stationuuid, station);
						}
						if (limit !== null || page.length < pageSize) break;
					}
					if (!mapped.size) continue;
					this.stations = [...mapped.values()];
					return;
				} catch {
					if (request.signal.aborted) return;
					// Restart on the next mirror so offsets stay within one catalog.
				}
			}
			this.stationsError = 'Unable to load radio signals';
		} finally {
			if (this.globeRequest === request) {
				this.globeRequest = null;
				this.isLoadingStations = false;
			}
		}
	}

	async loadMoreSignals(): Promise<void> {
		if (this.isLoadingDirectory || !this.directoryHasMore) return;
		this.isLoadingDirectory = true;
		this.directoryError = null;

		try {
			const page = await fetchSignalsPage(this.directoryOffset);
			this.directoryStations = appendUniqueStations(this.directoryStations, page.stations);
			this.directoryHasMore = page.nextOffset !== null;
			if (page.nextOffset !== null) this.directoryOffset = page.nextOffset;
		} catch {
			this.directoryError = 'Unable to load radio signals';
		} finally {
			this.isLoadingDirectory = false;
		}
	}

	playStation(station: RadioStation): void {
		const audio = this.ensureAudio();
		if (!audio) return;

		if (this.currentStation?.stationuuid === station.stationuuid) {
			this.togglePlay();
			return;
		}

		this.stopRecording();
		this.recordingError = null;
		this.currentStation = station;
		this.isBuffering = true;
		this.isPlaying = false;
		this.playbackError = null;

		const streamUrl = station.url_resolved || station.url;
		this.prepareAudioAnalyser(audio);
		audio.src = streamUrl;
		audio.play().catch(() => {
			this.isBuffering = false;
			this.isPlaying = false;
			this.playbackError = 'Playback blocked or stream offline';
		});

		this.addToHistory(station);
		void this.fetchStationWeather(station);
	}

	private weatherCodeToLabel(code: number): string {
		if (code === 0) return 'Clear';
		if (code <= 3) return 'Cloudy';
		if (code <= 48) return 'Fog';
		if (code <= 67) return 'Rain';
		if (code <= 77) return 'Snow';
		if (code <= 82) return 'Showers';
		return 'Storm';
	}

	private async fetchStationWeather(station: RadioStation): Promise<void> {
		this.stationWeather = null;
		if (station.geo_lat == null || station.geo_long == null) return;
		const targetId = station.stationuuid;
		try {
			const res = await fetch(
				`https://api.open-meteo.com/v1/forecast?latitude=${station.geo_lat}&longitude=${station.geo_long}&current=temperature_2m,weather_code&timezone=auto`
			);
			if (!res.ok) return;
			const data = (await res.json()) as {
				current?: { temperature_2m?: number; weather_code?: number };
				timezone?: string;
			};
			if (this.currentStation?.stationuuid !== targetId) return;
			if (data?.current && typeof data.current.temperature_2m === 'number') {
				this.stationWeather = {
					temp: Math.round(data.current.temperature_2m),
					label: this.weatherCodeToLabel(Number(data.current.weather_code ?? 0)),
					timezone: typeof data.timezone === 'string' ? data.timezone : 'UTC'
				};
			}
		} catch {
			// ignore weather fetch errors
		}
	}

	playRandomStation(): void {
		if (this.stations.length === 0) return;
		const preferred = this.stations.filter((s) => this.matchesPreferences(s));
		const candidates = preferred.length > 0 ? preferred : this.stations;
		const pool =
			candidates.length > 1 && this.currentStation
				? candidates.filter((s) => s.stationuuid !== this.currentStation?.stationuuid)
				: candidates;
		const random = pool[Math.floor(Math.random() * pool.length)];
		if (random) {
			this.playStation(random);
		}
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
			this.prepareAudioAnalyser(audio);
			audio.play().catch(() => {
				this.isBuffering = false;
				this.playbackError = 'Unable to resume stream';
			});
		}
	}

	stopPlayback(): void {
		this.stopRecording();
		if (this.audio) {
			this.audio.pause();
			this.audio.removeAttribute('src');
			this.audio.load();
		}
		this.currentStation = null;
		this.stationWeather = null;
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

	async playStationByUuid(uuid: string): Promise<void> {
		const existing = this.stations.find((s) => s.stationuuid === uuid);
		if (existing) {
			this.playStation(existing);
			return;
		}
		try {
			const res = await fetch(
				`https://de1.api.radio-browser.info/json/stations/byuuid/${encodeURIComponent(uuid)}`
			);
			if (!res.ok) return;
			const data = (await res.json()) as RadioStation[];
			if (Array.isArray(data) && data[0]) {
				this.playStation(data[0]);
			}
		} catch {
			// Ignore network errors for shared station lookup
		}
	}

	private applyEqToFilters(preset: EqPreset): void {
		if (!this.lowFilter || !this.midFilter) return;
		if (preset === 'bass_boost') {
			this.lowFilter.gain.value = 7;
			this.midFilter.gain.value = -1;
		} else if (preset === 'voice') {
			this.lowFilter.gain.value = -4;
			this.midFilter.gain.value = 5;
		} else {
			this.lowFilter.gain.value = 0;
			this.midFilter.gain.value = 0;
		}
	}

	setEqPreset(preset: EqPreset): void {
		this.eqPreset = preset;
		saveToStorage(EQ_KEY, preset);
		this.applyEqToFilters(preset);
	}

	setVolume(value: number): void {
		const clamped = Math.max(0, Math.min(1, value));
		this.volume = clamped;
		if (clamped > 0 && this.muted) this.muted = false;
		if (this.audio) this.audio.volume = this.muted ? 0 : clamped;
		saveToStorage(VOLUME_KEY, clamped);
	}

	toggleMute(): void {
		this.muted = !this.muted;
		if (this.audio) this.audio.volume = this.muted ? 0 : this.volume;
	}

	startRecording(): void {
		if (this.mediaRecorder || this.isSavingRecording || !this.isPlaying || !this.currentStation)
			return;

		this.recordingError = null;
		if (!this.recordDest || typeof MediaRecorder === 'undefined') {
			this.recordingError = 'Recording is unavailable in this browser';
			return;
		}

		const stationName = this.currentStation.name;
		const chunks: Blob[] = [];
		try {
			const recorder = new MediaRecorder(this.recordDest.stream);
			let failed = false;
			recorder.ondataavailable = (event) => {
				if (event.data.size > 0) chunks.push(event.data);
			};
			recorder.onerror = () => {
				failed = true;
				this.recordingError = 'Recording failed';
			};
			recorder.onstop = () => {
				this.mediaRecorder = null;
				this.isRecording = false;
				if (this.recordTimer !== null) {
					clearInterval(this.recordTimer);
					this.recordTimer = null;
				}
				if (!failed) void this.exportRecordingAsMp3(stationName, chunks);
			};
			recorder.start(250);
			this.mediaRecorder = recorder;
			this.isRecording = true;
			this.recordingSeconds = 0;
			this.recordTimer = setInterval(() => {
				this.recordingSeconds += 1;
			}, 1000);
		} catch {
			this.recordingError = 'Unable to start recording';
		}
	}

	stopRecording(): void {
		if (this.mediaRecorder && this.mediaRecorder.state !== 'inactive') {
			this.mediaRecorder.stop();
		}
	}

	private async exportRecordingAsMp3(stationName: string, chunks: Blob[]): Promise<void> {
		if (chunks.length === 0 || !this.audioContext) {
			this.recordingError = 'No audio was recorded';
			return;
		}
		this.isSavingRecording = true;
		try {
			const { Mp3Encoder } = await import('@breezystack/lamejs');
			const blob = new Blob(chunks, { type: chunks[0].type });
			const arrayBuffer = await blob.arrayBuffer();
			const audioBuffer = await this.audioContext.decodeAudioData(arrayBuffer);

			const channels = Math.min(2, audioBuffer.numberOfChannels);
			const sampleRate = audioBuffer.sampleRate;
			const encoder = new Mp3Encoder(channels, sampleRate, 128);
			const mp3Data: BlobPart[] = [];

			const toInt16 = (float32: Float32Array) => {
				const int16 = new Int16Array(float32.length);
				for (let i = 0; i < float32.length; i++) {
					const s = Math.max(-1, Math.min(1, float32[i]));
					int16[i] = s < 0 ? s * 0x8000 : s * 0x7fff;
				}
				return int16;
			};

			const left = toInt16(audioBuffer.getChannelData(0));
			const right = channels > 1 ? toInt16(audioBuffer.getChannelData(1)) : left;
			const blockSize = 1152;

			for (let i = 0; i < left.length; i += blockSize) {
				const leftChunk = left.subarray(i, i + blockSize);
				const rightChunk = right.subarray(i, i + blockSize);
				const buf =
					channels > 1
						? encoder.encodeBuffer(leftChunk, rightChunk)
						: encoder.encodeBuffer(leftChunk);
				if (buf.length > 0) mp3Data.push(new Uint8Array(buf));
			}
			const endBuf = encoder.flush();
			if (endBuf.length > 0) mp3Data.push(new Uint8Array(endBuf));

			const mp3Blob = new Blob(mp3Data, { type: 'audio/mpeg' });
			const url = URL.createObjectURL(mp3Blob);
			const link = document.createElement('a');
			const slug =
				stationName
					.toLowerCase()
					.replace(/[^a-z0-9]+/g, '-')
					.replace(/^-|-$/g, '') || 'clip';
			link.href = url;
			link.download = `horizon-${slug}.mp3`;
			link.click();
			setTimeout(() => URL.revokeObjectURL(url), 1000);
		} catch {
			this.recordingError = 'Unable to save the MP3 recording';
		} finally {
			this.isSavingRecording = false;
		}
	}

	addCustomStation(name: string, url: string, country = 'Custom', tags = ''): void {
		const station: RadioStation = {
			stationuuid: `custom-${crypto.randomUUID()}`,
			name: name.trim(),
			url: url.trim(),
			url_resolved: url.trim(),
			country: country.trim() || 'Custom',
			countrycode: '',
			tags: tags.trim(),
			language: '',
			geo_lat: null,
			geo_long: null,
			codec: 'STREAM',
			bitrate: 0
		};
		this.customStations = [station, ...this.customStations];
		saveToStorage(CUSTOM_STATIONS_KEY, this.customStations);
	}

	removeCustomStation(uuid: string): void {
		this.customStations = this.customStations.filter((s) => s.stationuuid !== uuid);
		saveToStorage(CUSTOM_STATIONS_KEY, this.customStations);
	}

	private startStatsTracker(): void {
		if (this.statsTimer) return;
		this.statsTimer = setInterval(() => {
			if (!this.isPlaying || !this.currentStation) return;
			const st = this.currentStation;
			this.stats.totalSeconds += 1;
			if (st.country) {
				this.stats.countrySeconds[st.country] = (this.stats.countrySeconds[st.country] ?? 0) + 1;
			}
			const firstTag = st.tags
				?.split(',')
				.map((t) => t.trim())
				.find(Boolean);
			if (firstTag) {
				this.stats.genreSeconds[firstTag] = (this.stats.genreSeconds[firstTag] ?? 0) + 1;
			}
			this.statsTickCount += 1;
			if (this.statsTickCount % 10 === 0) {
				saveToStorage(STATS_KEY, this.stats);
			}
		}, 1000);
	}

	resetStats(): void {
		this.stats = { totalSeconds: 0, countrySeconds: {}, genreSeconds: {} };
		saveToStorage(STATS_KEY, this.stats);
	}

	setGlobeMode(mode: GlobeVisualMode): void {
		this.settings = { ...this.settings, globeMode: mode };
		saveToStorage(SETTINGS_KEY, this.settings);
		void this.fetchStations();
	}

	toggleGlobeGlow(): void {
		this.settings = { ...this.settings, globeGlow: !this.settings.globeGlow };
		saveToStorage(SETTINGS_KEY, this.settings);
	}

	toggleHopMode(): void {
		this.settings = { ...this.settings, hopMode: !this.settings.hopMode };
		saveToStorage(SETTINGS_KEY, this.settings);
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
		void this.fetchStations();
	}

	matchesPreferences(station: RadioStation): boolean {
		const { preferredLanguages, preferredCountries } = this.settings;
		if (preferredLanguages.length > 0) {
			const stationLang = (station.language || '').toLowerCase();
			const langMatch = preferredLanguages.some((l) => stationLang.includes(l.toLowerCase()));
			if (!langMatch) return false;
		}
		if (preferredCountries.length > 0) {
			const countryMatch = preferredCountries.some((country) => matchesCountry(station, country));
			if (!countryMatch) return false;
		}
		return true;
	}
}

export const radioStore = new RadioStore();
