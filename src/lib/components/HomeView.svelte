<script lang="ts">
	import { onMount } from 'svelte';
	import { Settings, Search, Radio } from 'lucide-svelte';
	import { radioStore } from '#lib/radio.svelte';
	import type { RadioStation } from '#lib/types';

	let globeContainer: HTMLDivElement | undefined = $state();
	// eslint-disable-next-line @typescript-eslint/no-explicit-any
	let globeInstance: any = null;

	let nearbyStations = $derived.by(() => {
		const current = radioStore.currentStation;
		if (current) {
			const sameCountry = radioStore.stations.filter(
				(s) => s.country === current.country && s.stationuuid !== current.stationuuid
			);
			if (sameCountry.length >= 2) return sameCountry.slice(0, 2);
		}
		return radioStore.stations.slice(0, 2);
	});

	onMount(() => {
		let resizeObserver: ResizeObserver | null = null;
		let destroyed = false;

		(async () => {
			if (!globeContainer) return;
			const GlobeModule = await import('globe.gl');
			if (destroyed || !globeContainer) return;

			const Globe = GlobeModule.default;
			const width = globeContainer.clientWidth || 380;
			const height = globeContainer.clientHeight || 420;

			globeInstance = new Globe(globeContainer)
				.width(width)
				.height(height)
				.backgroundColor('rgba(0,0,0,0)')
				.globeImageUrl('https://unpkg.com/three-globe/example/img/earth-blue-marble.jpg')
				.bumpImageUrl('https://unpkg.com/three-globe/example/img/earth-topology.png')
				.showAtmosphere(true)
				.atmosphereColor('#00FF7F')
				.atmosphereAltitude(0.18)
				.pointLat((d: object) => (d as RadioStation).geo_lat ?? 0)
				.pointLng((d: object) => (d as RadioStation).geo_long ?? 0)
				.pointColor((d: object) => {
					const st = d as RadioStation;
					return radioStore.currentStation?.stationuuid === st.stationuuid
						? '#FFFFFF'
						: '#00FF7F';
				})
				.pointAltitude((d: object) => {
					const st = d as RadioStation;
					return radioStore.currentStation?.stationuuid === st.stationuuid ? 0.08 : 0.015;
				})
				.pointRadius((d: object) => {
					const st = d as RadioStation;
					return radioStore.currentStation?.stationuuid === st.stationuuid ? 0.55 : 0.28;
				})
				.pointLabel(
					(d: object) =>
						`<div style="background:#141419;color:#fff;padding:6px 10px;border-radius:8px;border:1px solid rgba(0,255,127,0.4);font-family:Figtree,sans-serif;font-size:12px;">
							<div style="font-weight:700;color:#00FF7F;">${(d as RadioStation).name}</div>
							<div style="color:#888;font-size:11px;">${(d as RadioStation).country || 'Global'}</div>
						</div>`
				)
				.onPointClick((point: object) => {
					radioStore.playStation(point as RadioStation);
				});

			const controls = globeInstance.controls();
			if (controls) {
				controls.autoRotate = true;
				controls.autoRotateSpeed = 0.45;
				controls.enableDamping = true;
			}

			globeInstance.pointOfView({ lat: 20, lng: 78, altitude: 2.1 });

			if (radioStore.stations.length > 0) {
				globeInstance.pointsData(radioStore.stations);
			}

			resizeObserver = new ResizeObserver(() => {
				if (globeInstance && globeContainer) {
					globeInstance.width(globeContainer.clientWidth);
					globeInstance.height(globeContainer.clientHeight);
				}
			});
			resizeObserver.observe(globeContainer);
		})();

		return () => {
			destroyed = true;
			resizeObserver?.disconnect();
			if (globeInstance && typeof globeInstance._destructor === 'function') {
				globeInstance._destructor();
			}
		};
	});

	$effect(() => {
		const stations = radioStore.stations;
		const _currentId = radioStore.currentStation?.stationuuid;
		void _currentId;
		if (globeInstance) {
			globeInstance.pointsData(stations);
		}
	});
</script>

<div class="relative flex min-h-screen flex-col items-center px-5 pt-6 pb-32 lg:px-8 lg:pb-10">
	<!-- Top Header -->
	<header class="flex w-full max-w-2xl items-center justify-between lg:max-w-7xl">
		<div>
			<p class="text-[11px] font-bold tracking-[0.2em] text-[#00FF7F] uppercase">RADIO</p>
			<h1 class="text-[28px] leading-tight font-bold tracking-tight text-white">
				Horizon Explorer
			</h1>
		</div>

		<!-- Desktop Center Hint Pill -->
		<div class="hidden lg:block">
			<div
				class="inline-flex items-center gap-2 rounded-full border border-white/5 bg-[#1E1E24]/90 px-4 py-2"
			>
				<Search class="h-3.5 w-3.5 text-[#00FF7F]" />
				<span class="text-[11px] font-semibold tracking-[0.14em] text-[#888888] uppercase">
					SCROLL TO ZOOM · DRAG TO LOCATE SIGNALS
				</span>
			</div>
		</div>

		<button
			type="button"
			onclick={() => (radioStore.activeTab = 'settings')}
			class="flex h-11 w-11 cursor-pointer items-center justify-center rounded-full bg-[#1E1E24] text-[#888888] transition-colors hover:bg-[#2A2A32] hover:text-white lg:hidden"
			aria-label="Preferences"
		>
			<Settings class="h-5 w-5" />
		</button>
	</header>

	<!-- Mobile Hint Pill -->
	<div class="mt-6 lg:hidden">
		<div
			class="inline-flex items-center gap-2 rounded-full border border-white/5 bg-[#1E1E24]/90 px-4 py-2"
		>
			<Search class="h-3.5 w-3.5 text-[#00FF7F]" />
			<span class="text-[11px] font-semibold tracking-[0.14em] text-[#888888] uppercase">
				PINCH TO LOCATE SIGNALS
			</span>
		</div>
	</div>

	<!-- Main Content: Mobile stacked, Desktop 2-column -->
	<div
		class="mt-2 flex w-full max-w-2xl flex-1 flex-col items-center justify-center lg:mt-6 lg:grid lg:max-w-7xl lg:grid-cols-[1fr_360px] lg:items-stretch lg:gap-6"
	>
		<!-- Left: 3D Globe -->
		<div
			class="relative flex w-full flex-col items-center justify-center lg:rounded-3xl lg:border lg:border-white/[0.06] lg:bg-[#141419]/60 lg:p-6"
		>
			<!-- Desktop subtle corner brackets -->
			<span
				class="pointer-events-none absolute top-4 left-4 hidden h-5 w-5 border-t-2 border-l-2 border-[#00FF7F]/40 lg:block"
			></span>
			<span
				class="pointer-events-none absolute top-4 right-4 hidden h-5 w-5 border-t-2 border-r-2 border-[#00FF7F]/40 lg:block"
			></span>
			<span
				class="pointer-events-none absolute bottom-4 left-4 hidden h-5 w-5 border-b-2 border-l-2 border-[#00FF7F]/40 lg:block"
			></span>
			<span
				class="pointer-events-none absolute right-4 bottom-4 hidden h-5 w-5 border-r-2 border-b-2 border-[#00FF7F]/40 lg:block"
			></span>

			<div
				bind:this={globeContainer}
				class="h-[380px] w-full max-w-[460px] cursor-grab active:cursor-grabbing sm:h-[440px] lg:h-[560px] lg:max-w-[680px]"
			></div>
		</div>

		<!-- Right Column: Signal Analyzer + Desktop Spectrum & Nearby -->
		<div class="flex w-full flex-col items-center lg:items-stretch lg:justify-between lg:gap-5">
			<!-- Signal Analyzer Card -->
			<div
				class="pointer-events-none relative z-10 -mt-20 w-full max-w-sm rounded-2xl border border-white/10 bg-[#141419]/80 p-5 shadow-2xl backdrop-blur-md lg:pointer-events-auto lg:mt-0 lg:max-w-none lg:bg-[#141419]"
			>
				<p class="text-[11px] font-bold tracking-[0.16em] text-[#00FF7F] uppercase">
					SIGNAL ANALYZER
				</p>
				<p class="mt-1 truncate text-base font-bold tracking-wide text-white uppercase">
					{#if radioStore.isBuffering && radioStore.currentStation}
						TUNING - {radioStore.currentStation.name}
					{:else if radioStore.isPlaying && radioStore.currentStation}
						LIVE - {radioStore.currentStation.name}
					{:else if radioStore.isLoadingStations}
						SCANNING GLOBAL FREQUENCIES...
					{:else}
						READY - SELECT NODE ON GLOBE
					{/if}
				</p>

				<div class="mt-3 h-[3px] w-full overflow-hidden rounded-full bg-[#1E1E24]">
					<div
						class="h-full rounded-full bg-[#00FF7F] transition-all duration-500 {radioStore.isLoadingStations ||
						radioStore.isBuffering
							? 'w-2/3 animate-pulse'
							: 'w-full'}"
					></div>
				</div>

				<div class="mt-3 space-y-0.5">
					<p class="text-[11px] font-medium tracking-[0.1em] text-[#888888] uppercase">
						{radioStore.stations.length} ACTIVE NODES MAPPED
					</p>
					<p class="text-[10px] font-semibold tracking-[0.12em] text-[#1E5D3B] uppercase">
						FOR FULL LIST VISIT STATION SECTIONS
					</p>
				</div>
			</div>

			<!-- Desktop Only: Spectrum Card -->
			<div
				class="hidden rounded-2xl border border-white/[0.06] bg-[#141419] p-5 lg:block"
			>
				<div class="flex items-center justify-between">
					<p class="text-[11px] font-bold tracking-[0.16em] text-[#00FF7F] uppercase">SPECTRUM</p>
					<span class="text-[10px] font-semibold tracking-wider text-[#666666] uppercase">
						{radioStore.isPlaying ? 'LIVE' : 'IDLE'}
					</span>
				</div>
				<div class="mt-4 h-16 w-full">
					<svg viewBox="0 0 300 60" class="h-full w-full" preserveAspectRatio="none">
						<defs>
							<linearGradient id="specGrad" x1="0" y1="0" x2="0" y2="1">
								<stop offset="0%" stop-color="#00FF7F" stop-opacity="0.35" />
								<stop offset="100%" stop-color="#00FF7F" stop-opacity="0" />
							</linearGradient>
						</defs>
						<path
							d="M0,35 Q35,20 70,35 T140,30 T210,38 T280,25 L300,32 L300,60 L0,60 Z"
							fill="url(#specGrad)"
						/>
						<path
							d="M0,35 Q35,20 70,35 T140,30 T210,38 T280,25 L300,32"
							fill="none"
							stroke="#00FF7F"
							stroke-width="2"
						/>
					</svg>
				</div>
			</div>

			<!-- Desktop Only: Nearby Signals Card -->
			<div
				class="hidden flex-1 flex-col justify-between rounded-2xl border border-white/[0.06] bg-[#141419] p-5 lg:flex"
			>
				<div>
					<p class="text-[11px] font-bold tracking-[0.16em] text-[#00FF7F] uppercase">
						NEARBY SIGNALS
					</p>
					<div class="mt-3 space-y-2.5">
						{#if nearbyStations.length === 0}
							<p class="text-xs text-[#666666]">Loading nearby stations...</p>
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

				<button
					type="button"
					onclick={() => (radioStore.activeTab = 'signals')}
					class="mt-4 w-full cursor-pointer rounded-full border border-[#00FF7F]/40 py-2.5 text-[11px] font-bold tracking-wider text-[#00FF7F] uppercase transition-colors hover:bg-[#00FF7F] hover:text-[#0F0F13]"
				>
					OPEN STATION LIST
				</button>
			</div>
		</div>
	</div>
</div>
