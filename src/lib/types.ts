export interface RadioStation {
	stationuuid: string;
	name: string;
	url: string;
	url_resolved: string;
	homepage?: string;
	favicon?: string;
	tags?: string;
	country: string;
	countrycode?: string;
	state?: string;
	language?: string;
	geo_lat: number | null;
	geo_long: number | null;
	bitrate?: number;
	codec?: string;
	clickcount?: number;
}

export type GlobeVisualMode = 'performance' | 'balanced' | 'high_fidelity';

export interface AppSettings {
	globeMode: GlobeVisualMode;
	globeGlow?: boolean;
	preferredLanguages: string[];
	preferredCountries: string[];
	hopMode?: boolean;
}

export type EqPreset = 'flat' | 'bass_boost' | 'voice';

export interface ListeningStats {
	totalSeconds: number;
	countrySeconds: Record<string, number>;
	genreSeconds: Record<string, number>;
}

export type ActiveTab = 'home' | 'signals' | 'library' | 'settings';
