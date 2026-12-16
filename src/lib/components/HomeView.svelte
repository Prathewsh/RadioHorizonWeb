<script lang="ts">
	import { onMount } from 'svelte';
	import type { GlobeInstance } from 'globe.gl';
	import type { PerspectiveCamera } from 'three';
	import { Settings, Search, Radio, Shuffle } from 'lucide-svelte';
	import {
		appendUniqueStations,
		applyStationPreferences,
		COUNTRY_LOCATIONS,
		fetchSignalsPage,
		matchesCountry,
		radioStore
	} from '#lib/radio.svelte';
	import earthImage from '#lib/assets/earth-blue-marble.webp';
	import earthBump from '#lib/assets/earth-topology.webp';
	import type { RadioStation } from '#lib/types';
	import { spotifyStore } from '#lib/spotify.svelte';

	let globeContainer: HTMLDivElement | undefined = $state();
	let starsCanvas: HTMLCanvasElement | undefined = $state();
	let spectrumCanvas: HTMLCanvasElement | undefined = $state();
	const radioSpectrumActive = $derived(radioStore.isPlaying && !radioStore.isBuffering);
	const spotifyActivityActive = $derived(!radioSpectrumActive && spotifyStore.playingUri !== null);
	const atmosphereAltitude = 0.18;
	let globeInstance = $state.raw<(GlobeInstance & { _destructor?: () => void }) | null>(null);
	let globeAttempt = $state(0);
	let globeError = $state<string | null>(null);

	let preferredCountry = $derived(radioStore.settings.preferredCountries[0]);
	let preferredLanguages = $derived(radioStore.settings.preferredLanguages);
	let hasPreferences = $derived(Boolean(preferredCountry || preferredLanguages.length));
	let suggestedStations = $state<RadioStation[]>([]);
	let loadingSuggestions = $state(false);
	let suggestionError = $state(false);

	let preferredStations = $derived(
		hasPreferences
			? radioStore.stations.filter(
					(station) =>
						radioStore.matchesPreferences(station) &&
						(!preferredCountry || matchesCountry(station, preferredCountry))
				)
			: []
	);

	interface ConstellationArc {
		startLat: number;
		startLng: number;
		endLat: number;
		endLng: number;
		target: RadioStation;
		reason: string;
	}

	let constellationArcs = $derived.by((): ConstellationArc[] => {
		if (!radioStore.settings.hopMode) return [];
		const current = radioStore.currentStation;
		if (!current || current.geo_lat == null || current.geo_long == null) return [];

		const currentTags = (current.tags || '')
			.split(',')
			.map((t) => t.trim().toLowerCase())
			.filter((t) => t.length > 2);
		const currentLang = (current.language || '').trim().toLowerCase();

		const matches: { station: RadioStation; reason: string }[] = [];
		for (const s of radioStore.stations) {
			if (s.stationuuid === current.stationuuid) continue;
			if (s.geo_lat == null || s.geo_long == null) continue;
			if ((s.country || '').toLowerCase() === (current.country || '').toLowerCase()) continue;

			const sTags = (s.tags || '')
				.split(',')
				.map((t) => t.trim().toLowerCase())
				.filter(Boolean);
			const sharedTag = currentTags.find((t) => sTags.includes(t));
			if (sharedTag) {
				matches.push({ station: s, reason: sharedTag });
			} else if (currentLang && (s.language || '').toLowerCase().includes(currentLang)) {
				matches.push({ station: s, reason: current.language || currentLang });
			}
			if (matches.length >= 6) break;
		}

		return matches.map(({ station, reason }) => ({
			startLat: current.geo_lat!,
			startLng: current.geo_long!,
			endLat: station.geo_lat!,
			endLng: station.geo_long!,
			target: station,
			reason
		}));
	});

	function formatLocalTime(timezone: string): string {
		try {
			return new Intl.DateTimeFormat('en-US', {
				timeZone: timezone,
				hour: 'numeric',
				minute: '2-digit'
			}).format(new Date());
		} catch {
			return '';
		}
	}

	let nearbyStations = $derived.by(() => {
		const current = radioStore.currentStation;
		if (hasPreferences) {
			return appendUniqueStations(preferredStations, suggestedStations)
				.filter((station) => station.stationuuid !== current?.stationuuid)
				.slice(0, 2);
		}
		if (current) {
			const sameCountry = radioStore.stations.filter(
				(s) => s.country === current.country && s.stationuuid !== current.stationuuid
			);
			if (sameCountry.length >= 2) return sameCountry.slice(0, 2);
		}
		return radioStore.stations.slice(0, 2);
	});

	$effect(() => {
		const country = preferredCountry;
		const languages = [...preferredLanguages];
		const currentId = radioStore.currentStation?.stationuuid;
		const localCount = preferredStations.filter(
			(station) => station.stationuuid !== currentId
		).length;
		suggestedStations = [];
		suggestionError = false;
		if (!hasPreferences || localCount >= 2) {
			loadingSuggestions = false;
			return;
		}

		const request = new AbortController();
		loadingSuggestions = true;
		void loadSuggestions(country, languages, currentId, request.signal);
		return () => request.abort();
	});

	async function loadSuggestions(
		country: string | undefined,
		languages: string[],
		currentId: string | undefined,
		signal: AbortSignal
	) {
		try {
			let matches: RadioStation[] = [];
			for (const language of languages.length ? languages : ['']) {
				const filters = new URLSearchParams({
					order: 'clickcount',
					reverse: 'true',
					hidebroken: 'true'
				});
				applyStationPreferences(filters, country ?? '', language);
				const page = await fetchSignalsPage(0, filters, signal);
				if (signal.aborted) return;
				const eligible = page.stations.filter(
					(station) =>
						station.stationuuid !== currentId &&
						(station.url_resolved || station.url) &&
						radioStore.matchesPreferences(station) &&
						(!country || matchesCountry(station, country))
				);
				matches = appendUniqueStations(matches, eligible);
				suggestedStations = matches;
				if (matches.length >= 2) break;
			}
		} catch {
			if (!signal.aborted) suggestionError = true;
		} finally {
			if (!signal.aborted) loadingSuggestions = false;
		}
	}

	$effect(() => {
		const canvas = spectrumCanvas;
		const spotifyActive = spotifyActivityActive;
		const analyser = radioSpectrumActive ? radioStore.getAudioAnalyser() : null;
		if (!canvas || (!analyser && !spotifyActive)) return;
		const context = canvas.getContext('2d');
		if (!context) return;

		const { width, height } = canvas;
		const barCount = 32;
		const barWidth = width / barCount;
		const samples = analyser ? new Uint8Array(analyser.frequencyBinCount) : null;
		const hzPerBin = analyser ? analyser.context.sampleRate / analyser.fftSize : 0;
		const bands = samples
			? Array.from({ length: barCount + 1 }, (_, index) =>
					Math.min(samples.length, Math.floor((50 * 240 ** (index / barCount)) / hzPerBin))
				)
			: [];
		const gradient = context.createLinearGradient(0, 0, 0, height);
		gradient.addColorStop(0, '#00FF7F');
		gradient.addColorStop(1, '#006B3C');
		context.fillStyle = gradient;
		const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

		let frame = 0;
		function draw(timestamp: number) {
			if (!context) return;
			if (analyser && samples) analyser.getByteFrequencyData(samples);
			context.clearRect(0, 0, width, height);

			for (let index = 0; index < barCount; index++) {
				let level = 0;
				if (samples) {
					const start = bands[index];
					const end = Math.max(start + 1, bands[index + 1]);
					for (let bin = start; bin < end && bin < samples.length; bin++) {
						level = Math.max(level, samples[bin] / 255);
					}
				} else {
					// Playback status drives this animation independently of the song's audio.
					const time = reducedMotion.matches ? 0 : timestamp;
					const wave = Math.sin(time / (190 + (index % 5) * 55) + index * 0.83);
					level = 0.1 + 0.42 * ((1 + wave) / 2);
				}
				const barHeight = level * height;
				context.fillRect(index * barWidth, height - barHeight, barWidth - 4, barHeight);
			}

			if (analyser || !reducedMotion.matches) frame = requestAnimationFrame(draw);
		}

		const observer = new ResizeObserver(([entry]) => {
			cancelAnimationFrame(frame);
			if (entry.contentRect.width > 0) frame = requestAnimationFrame(draw);
		});
		observer.observe(canvas);
		return () => {
			observer.disconnect();
			cancelAnimationFrame(frame);
			context.clearRect(0, 0, width, height);
		};
	});

	onMount(() => {
		if (
			!radioStore.isLoadingStations &&
			(!radioStore.stations.length || radioStore.stationsError)
		) {
			void radioStore.fetchStations();
		}
	});

	onMount(() => {
		const canvas = starsCanvas;
		if (!canvas) return;
		const ctx = canvas.getContext('2d');
		if (!ctx) return;

		interface ShootingStar {
			x: number;
			y: number;
			vx: number;
			vy: number;
			length: number;
			alpha: number;
			decay: number;
		}

		const stars: ShootingStar[] = [];
		let rafId = 0;
		let nextSpawn = performance.now() + 800 + Math.random() * 2000;

		const resize = () => {
			const dpr = window.devicePixelRatio || 1;
			canvas.width = window.innerWidth * dpr;
			canvas.height = window.innerHeight * dpr;
			ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
		};
		resize();
		window.addEventListener('resize', resize);

		const spawnStar = () => {
			const fromTop = Math.random() < 0.7;
			const x = fromTop ? Math.random() * window.innerWidth : -20;
			const y = fromTop ? -20 : Math.random() * window.innerHeight * 0.6;
			const angle = Math.PI / 6 + Math.random() * (Math.PI / 5);
			const speed = 7 + Math.random() * 6;
			stars.push({
				x,
				y,
				vx: Math.cos(angle) * speed,
				vy: Math.sin(angle) * speed,
				length: 60 + Math.random() * 70,
				alpha: 0.9,
				decay: 0.015 + Math.random() * 0.015
			});
		};

		const tick = (now: number) => {
			ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);

			if (now >= nextSpawn) {
				spawnStar();
				nextSpawn = now + 1500 + Math.random() * 3000;
			}

			for (let i = stars.length - 1; i >= 0; i--) {
				const s = stars[i];
				s.x += s.vx;
				s.y += s.vy;
				s.alpha -= s.decay;

				if (s.alpha <= 0) {
					stars.splice(i, 1);
					continue;
				}

				const mag = Math.hypot(s.vx, s.vy);
				const tx = s.x - (s.vx / mag) * s.length;
				const ty = s.y - (s.vy / mag) * s.length;

				const grad = ctx.createLinearGradient(s.x, s.y, tx, ty);
				grad.addColorStop(0, `rgba(255, 255, 255, ${s.alpha})`);
				grad.addColorStop(0.3, `rgba(180, 230, 255, ${s.alpha * 0.5})`);
				grad.addColorStop(1, 'rgba(180, 230, 255, 0)');

				ctx.strokeStyle = grad;
				ctx.lineWidth = 1.5;
				ctx.beginPath();
				ctx.moveTo(s.x, s.y);
				ctx.lineTo(tx, ty);
				ctx.stroke();
			}

			rafId = requestAnimationFrame(tick);
		};

		rafId = requestAnimationFrame(tick);

		return () => {
			cancelAnimationFrame(rafId);
			window.removeEventListener('resize', resize);
		};
	});

	$effect(() => {
		const container = globeContainer;
		if (!container) return;
		// Track retries independently of the renderer instance.
		void globeAttempt;
		return startGlobe(container);
	});

	function startGlobe(container: HTMLDivElement) {
		globeError = null;
		let resizeObserver: ResizeObserver | null = null;
		let destroyed = false;
		let instance: (GlobeInstance & { _destructor?: () => void }) | null = null;
		let canvas: HTMLCanvasElement | null = null;
		const onContextLost = (event: Event) => {
			event.preventDefault();
			globeError = 'The globe lost its graphics connection.';
		};
		const onContextRestored = () => globeAttempt++;
		let onMouseEnter: (() => void) | null = null;
		let onMouseLeave: (() => void) | null = null;

		void (async () => {
			const GlobeModule = await import('globe.gl');
			if (destroyed) return;

			const Globe = GlobeModule.default;
			const width = container.clientWidth || 380;
			const height = container.clientHeight || 420;

			instance = new Globe(container, { waitForGlobeReady: false });
			instance
				.width(width)
				.height(height)
				.backgroundColor('rgba(0,0,0,0)')
				.globeImageUrl(earthImage)
				.bumpImageUrl(earthBump)
				.showAtmosphere(Boolean(radioStore.settings.globeGlow))
				.atmosphereColor('#00FF7F')
				.atmosphereAltitude(atmosphereAltitude)
				.pointLat((d: object) => (d as RadioStation).geo_lat ?? 0)
				.pointLng((d: object) => (d as RadioStation).geo_long ?? 0)
				.pointColor(() => '#00FF7F')
				.pointAltitude(() => 0.002)
				.ringLat((d: object) => (d as RadioStation).geo_lat ?? 0)
				.ringLng((d: object) => (d as RadioStation).geo_long ?? 0)
				.ringColor(() => (t: number) => `rgba(0, 255, 127, ${1 - t})`)
				.ringMaxRadius(2.5)
				.ringPropagationSpeed(2.2)
				.ringRepeatPeriod(1100)
				.pointLabel(
					(d: object) =>
						`<div style="background:#141419;color:#fff;padding:6px 10px;border-radius:8px;border:1px solid rgba(0,255,127,0.4);font-family:Figtree,sans-serif;font-size:12px;">
							<div style="font-weight:700;color:#00FF7F;">${(d as RadioStation).name}</div>
							<div style="color:#888;font-size:11px;">${(d as RadioStation).country || 'Global'}</div>
						</div>`
				)
				.onPointClick((point: object) => {
					radioStore.playStation(point as RadioStation);
				})
				.arcStartLat((d: object) => (d as ConstellationArc).startLat)
				.arcStartLng((d: object) => (d as ConstellationArc).startLng)
				.arcEndLat((d: object) => (d as ConstellationArc).endLat)
				.arcEndLng((d: object) => (d as ConstellationArc).endLng)
				.arcColor(() => ['rgba(255, 140, 0, 0.9)', 'rgba(255, 59, 48, 0.45)'])
				.arcDashLength(0.45)
				.arcDashGap(0.25)
				.arcDashAnimateTime(1800)
				.arcStroke(0.6)
				.arcLabel((d: object) => {
					const arc = d as ConstellationArc;
					return `<div style="background:#141419;color:#fff;padding:6px 10px;border-radius:8px;border:1px solid rgba(0,255,127,0.4);font-family:Figtree,sans-serif;font-size:12px;">
						<div style="font-weight:700;color:#00FF7F;">Hop to ${arc.target.name}</div>
						<div style="color:#888;font-size:11px;">${arc.target.country || 'Global'} · ${arc.reason}</div>
					</div>`;
				})
				.onArcClick((arc: object) => {
					radioStore.playStation((arc as ConstellationArc).target);
				});

			const controls = instance.controls();
			if (controls) {
				controls.autoRotate = true;
				controls.autoRotateSpeed = 0.2;
				controls.enableDamping = true;
			}

			onMouseEnter = () => {
				if (controls) controls.autoRotate = false;
			};
			onMouseLeave = () => {
				if (controls) controls.autoRotate = true;
			};
			container.addEventListener('mouseenter', onMouseEnter);
			container.addEventListener('mouseleave', onMouseLeave);

			const camera = instance.camera() as PerspectiveCamera;
			const desktopLayout = window.matchMedia('(min-width: 64rem)');
			const positionGlobe = (canvasWidth: number, canvasHeight: number) => {
				const offset = desktopLayout.matches ? Math.round(canvasWidth * 0.06) : 0;
				camera.setViewOffset(canvasWidth, canvasHeight, offset, 0, canvasWidth, canvasHeight);
				return canvasWidth - offset * 2;
			};
			const fitWidth = positionGlobe(width, height);
			const verticalHalfFov = (camera.getEffectiveFOV() * Math.PI) / 360;
			const limitingHalfFov = Math.atan(Math.tan(verticalHalfFov) * Math.min(1, fitWidth / height));
			// Altitude is measured from the surface in globe radii.
			const altitude = (1 + atmosphereAltitude) / Math.sin(limitingHalfFov) - 1;
			const { lat, lng } = COUNTRY_LOCATIONS[preferredCountry] ?? COUNTRY_LOCATIONS.India;
			instance.pointOfView({ lat, lng, altitude });

			canvas = instance.renderer().domElement;
			canvas.addEventListener('webglcontextlost', onContextLost);
			canvas.addEventListener('webglcontextrestored', onContextRestored);
			resizeObserver = new ResizeObserver(() => {
				if (!instance || destroyed) return;
				const { clientWidth, clientHeight } = container;
				if (!clientWidth || !clientHeight) return;
				instance.width(clientWidth).height(clientHeight);
				positionGlobe(clientWidth, clientHeight);
			});
			resizeObserver.observe(container);
			globeInstance = instance;
		})().catch(() => {
			if (!destroyed) globeError = 'The globe could not start.';
		});

		return () => {
			destroyed = true;
			resizeObserver?.disconnect();
			if (onMouseEnter) container.removeEventListener('mouseenter', onMouseEnter);
			if (onMouseLeave) container.removeEventListener('mouseleave', onMouseLeave);
			canvas?.removeEventListener('webglcontextlost', onContextLost);
			canvas?.removeEventListener('webglcontextrestored', onContextRestored);
			const renderer = instance?.renderer();
			instance?._destructor?.();
			renderer?.forceContextLoss();
			if (globeInstance === instance) globeInstance = null;
			container.replaceChildren();
		};
	}

	$effect(() => {
		const glow = Boolean(radioStore.settings.globeGlow);
		if (globeInstance) {
			globeInstance.showAtmosphere(glow);
		}
	});

	$effect(() => {
		globeInstance?.pointsData(radioStore.stations);
	});

	$effect(() => {
		const activeStationId = radioStore.currentStation?.stationuuid;
		globeInstance?.pointRadius((point: object) =>
			(point as RadioStation).stationuuid === activeStationId ? 0.24 : 0.16
		);
	});

	$effect(() => {
		globeInstance?.arcsData(constellationArcs);
	});

	$effect(() => {
		const current = radioStore.currentStation;
		const activeRings =
			current && current.geo_lat != null && current.geo_long != null ? [current] : [];
		globeInstance?.ringsData(activeRings);
	});
</script>

<div
	class="relative isolate flex min-h-screen flex-col items-center {radioStore.currentStation
		? 'pb-44'
		: 'pb-32'} lg:pb-10"
>
	<canvas bind:this={starsCanvas} class="pointer-events-none fixed inset-0 z-0"></canvas>
	<div
		bind:this={globeContainer}
		class="fixed inset-0 z-0 cursor-grab active:cursor-grabbing [&>div]:absolute [&>div]:inset-0"
	></div>

	{#if globeError || radioStore.stationsError}
		<div
			class="fixed top-36 left-1/2 z-20 flex -translate-x-1/2 items-center gap-3 rounded-xl bg-[#141419] px-4 py-3 text-sm text-white"
			role="status"
		>
			<span>{globeError ?? radioStore.stationsError}</span>
			<button
				type="button"
				class="shrink-0 cursor-pointer font-semibold text-[#00FF7F] hover:underline"
				onclick={() => {
					if (globeError) globeAttempt++;
					if (radioStore.stationsError) void radioStore.fetchStations();
				}}
			>
				Try again
			</button>
		</div>
	{/if}

	<!-- Top Header -->
	<header
		class="pointer-events-none relative z-10 flex w-full items-start justify-between px-5 pt-4 lg:items-center lg:pr-3"
	>
		<div>
			<p class="text-[11px] font-bold tracking-[0.2em] text-[#00FF7F] uppercase">RADIO HORIZON</p>
			<h1 class="text-[28px] leading-tight font-bold tracking-tight text-white">Explorer</h1>
			{#if radioStore.settings.globeMode === 'high_fidelity'}
				<p class="mt-1 text-xs font-medium text-[#00FF7F]">High Fidelity mode enabled</p>
			{/if}
		</div>

		<!-- Desktop Center Hint Pill -->
		<div class="hidden lg:block lg:w-[360px]">
			<div
				class="flex w-full items-center justify-center rounded-full border border-white/5 bg-[#1E1E24]/90 px-3 py-2"
			>
				<span class="text-[11px] font-semibold tracking-[0.14em] text-[#888888] uppercase">
					SCROLL TO ZOOM · DRAG TO LOCATE SIGNALS
				</span>
			</div>
		</div>

		<div class="flex items-center gap-2 lg:hidden">
			<button
				type="button"
				onclick={() => radioStore.playRandomStation()}
				class="pointer-events-auto flex h-11 w-11 cursor-pointer items-center justify-center rounded-full bg-[#1E1E24] text-[#00FF7F] transition-colors hover:bg-[#2A2A32]"
				aria-label="Play random station"
				title="Random Signal"
			>
				<Shuffle class="h-5 w-5" />
			</button>
			<button
				type="button"
				onclick={() => (radioStore.activeTab = 'settings')}
				class="pointer-events-auto flex h-11 w-11 cursor-pointer items-center justify-center rounded-full bg-[#1E1E24] text-[#888888] transition-colors hover:bg-[#2A2A32] hover:text-white"
				aria-label="Preferences"
			>
				<Settings class="h-5 w-5" />
			</button>
		</div>
	</header>

	<!-- Mobile Hint Pill -->
	<div class="pointer-events-none relative z-10 mt-6 lg:hidden">
		<div
			class="inline-flex items-center gap-2 rounded-full border border-white/5 bg-[#1E1E24]/90 px-4 py-2"
		>
			<Search class="h-3.5 w-3.5 text-[#00FF7F]" />
			<span class="text-[11px] font-semibold tracking-[0.14em] text-[#888888] uppercase">
				PINCH TO LOCATE SIGNALS
			</span>
		</div>
	</div>

	<!-- Signal panels -->
	<div
		class="pointer-events-none relative z-10 mt-2 flex w-[calc(100%_-_2.5rem)] max-w-2xl flex-1 flex-col items-center justify-end lg:mt-3 lg:min-h-[560px] lg:w-full lg:max-w-none lg:items-end lg:pr-3"
	>
		<!-- Right Column: Signal Analyzer + Desktop Spectrum & Nearby -->
		<div
			class="flex w-full flex-col items-center lg:w-[360px] lg:flex-1 lg:items-stretch lg:justify-between lg:gap-5"
		>
			<!-- Signal Analyzer Card -->
			<div
				class="w-full max-w-sm rounded-2xl border border-white/10 bg-[#141419]/75 px-4 py-3 shadow-2xl backdrop-blur-md lg:pointer-events-auto lg:max-w-none lg:bg-[#141419] lg:p-5"
			>
				<div class="flex items-center justify-between gap-2">
					<p
						class="text-[10px] font-bold tracking-[0.16em] text-[#00FF7F] uppercase lg:text-[11px]"
					>
						SIGNAL ANALYZER
					</p>
					<p class="text-[10px] font-medium tracking-[0.1em] text-[#888888] uppercase lg:hidden">
						{radioStore.stations.length} SIGNALS
					</p>
				</div>
				<p
					class="mt-0.5 truncate text-sm font-bold tracking-wide text-white uppercase lg:mt-1 lg:text-base"
				>
					{#if radioStore.isBuffering && radioStore.currentStation}
						TUNING - {radioStore.currentStation.name}
					{:else if radioStore.isPlaying && radioStore.currentStation}
						LIVE - {radioStore.currentStation.name}
					{:else if radioStore.isLoadingStations}
						SCANNING GLOBAL FREQUENCIES...
					{:else if radioStore.stationsError}
						{radioStore.stationsError}
					{:else}
						READY - SELECT NODE ON GLOBE
					{/if}
				</p>

				<div
					class="mt-2 h-[2px] w-full overflow-hidden rounded-full bg-[#1E1E24] lg:mt-3 lg:h-[3px]"
				>
					<div
						class="h-full rounded-full bg-[#00FF7F] transition-all duration-500 {radioStore.isLoadingStations ||
						radioStore.isBuffering
							? 'w-2/3 animate-pulse'
							: 'w-full'}"
					></div>
				</div>

				<div class="mt-2 space-y-0.5 lg:mt-3">
					{#if radioStore.currentStation && radioStore.stationWeather}
						<p
							class="text-[10px] font-semibold tracking-[0.1em] text-[#00FF7F] uppercase lg:text-[11px]"
						>
							{formatLocalTime(radioStore.stationWeather.timezone)} · {radioStore.stationWeather
								.temp}°C {radioStore.stationWeather.label}
						</p>
					{/if}
					<p
						class="hidden text-[11px] font-medium tracking-[0.1em] text-[#888888] uppercase lg:block"
					>
						{radioStore.stations.length} SIGNALS MAPPED
					</p>
					<p
						class="hidden text-[10px] font-semibold tracking-[0.12em] text-[#1E5D3B] uppercase lg:block"
					>
						FOR FULL LIST VISIT STATION SECTIONS
					</p>
				</div>
			</div>

			<!-- Desktop Only: Spectrum Card -->
			<div
				class="pointer-events-auto hidden rounded-2xl border border-white/[0.06] bg-[#141419] p-5 lg:block"
			>
				<div class="flex items-center justify-between">
					<p class="text-[11px] font-bold tracking-[0.16em] text-[#00FF7F] uppercase">VISUALIZER</p>
					<span class="text-[10px] font-semibold tracking-wider text-[#666666] uppercase">
						{spotifyActivityActive
							? 'Spotify activity'
							: radioStore.isBuffering
								? 'BUFFERING'
								: radioStore.isPlaying
									? 'LIVE'
									: 'IDLE'}
					</span>
				</div>
				<canvas
					bind:this={spectrumCanvas}
					width="640"
					height="128"
					class="mt-4 h-16 w-full border-b border-[#00FF7F]/20"
					aria-hidden="true"
				></canvas>
			</div>

			<!-- Nearby Signals Card (Desktop Only) -->
			<div
				class="pointer-events-auto hidden flex-1 flex-col justify-between rounded-2xl border border-white/[0.06] bg-[#141419] p-5 lg:flex"
			>
				<div>
					<p class="text-[11px] font-bold tracking-[0.16em] text-[#00FF7F] uppercase">
						NEARBY SIGNALS
					</p>
					<div class="mt-3 space-y-2.5">
						{#if nearbyStations.length === 0}
							<p class="text-xs text-[#888888]">
								{loadingSuggestions || (!hasPreferences && radioStore.isLoadingStations)
									? 'Loading nearby stations…'
									: suggestionError || (!hasPreferences && radioStore.stationsError)
										? 'Unable to load nearby stations.'
										: hasPreferences
											? 'No signals match your preferences.'
											: 'No nearby signals found.'}
							</p>
						{:else}
							{#each nearbyStations as st (st.stationuuid)}
								<button
									type="button"
									onclick={() => radioStore.playStation(st)}
									class="flex w-full cursor-pointer items-center gap-3 rounded-xl bg-[#1E1E24]/60 p-2.5 text-left transition-colors hover:bg-[#1E1E24]"
								>
									<span
										class="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#0a1c11] text-[#00FF7F]"
									>
										<Radio class="h-4 w-4" />
									</span>
									<div class="min-w-0 flex-1">
										<p class="truncate text-xs font-semibold text-white">{st.name}</p>
										<p class="truncate text-[10px] text-[#666666] uppercase">
											{st.country || 'Global'}
										</p>
									</div>
								</button>
							{/each}
						{/if}
					</div>
				</div>

				<div class="mt-4 flex flex-col gap-2">
					<button
						type="button"
						onclick={() => radioStore.playRandomStation()}
						class="flex w-full cursor-pointer items-center justify-center gap-2 rounded-full bg-[#00FF7F] py-2.5 text-[11px] font-bold tracking-wider text-[#0F0F13] uppercase transition-colors hover:bg-[#33FFA5]"
					>
						<Shuffle class="h-3.5 w-3.5" />
						RANDOM SIGNAL
					</button>
					<button
						type="button"
						onclick={() => (radioStore.activeTab = 'signals')}
						class="w-full cursor-pointer rounded-full border border-[#00FF7F]/40 py-2.5 text-[11px] font-bold tracking-wider text-[#00FF7F] uppercase transition-colors hover:bg-[#00FF7F] hover:text-[#0F0F13]"
					>
						OPEN STATION LIST
					</button>
				</div>
			</div>
		</div>
	</div>
</div>
