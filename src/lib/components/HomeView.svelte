<script lang="ts">
	import { onMount } from 'svelte';
	import { Settings, Search } from 'lucide-svelte';
	import { radioStore } from '#lib/radio.svelte';
	import type { RadioStation } from '#lib/types';

	let globeContainer: HTMLDivElement | undefined = $state();
	// eslint-disable-next-line @typescript-eslint/no-explicit-any
	let globeInstance: any = null;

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
		// Track currentStation so point highlight updates
		const _currentId = radioStore.currentStation?.stationuuid;
		void _currentId;
		if (globeInstance) {
			globeInstance.pointsData(stations);
		}
	});
</script>

<div class="relative flex min-h-screen flex-col items-center px-5 pt-6 pb-32">
	<!-- Top Header -->
	<header class="flex w-full max-w-2xl items-center justify-between">
		<div>
			<p class="text-[11px] font-bold tracking-[0.2em] text-[#00FF7F] uppercase">RADIO</p>
			<h1 class="text-[28px] leading-tight font-bold tracking-tight text-white">
				Horizon Explorer
			</h1>
		</div>
		<button
			type="button"
			onclick={() => (radioStore.activeTab = 'settings')}
			class="flex h-11 w-11 cursor-pointer items-center justify-center rounded-full bg-[#1E1E24] text-[#888888] transition-colors hover:bg-[#2A2A32] hover:text-white"
			aria-label="Preferences"
		>
			<Settings class="h-5 w-5" />
		</button>
	</header>

	<!-- Pinch / Scroll Hint Pill -->
	<div class="mt-6">
		<div
			class="inline-flex items-center gap-2 rounded-full border border-white/5 bg-[#1E1E24]/90 px-4 py-2"
		>
			<Search class="h-3.5 w-3.5 text-[#00FF7F]" />
			<span class="text-[11px] font-semibold tracking-[0.14em] text-[#888888] uppercase">
				PINCH TO LOCATE SIGNALS
			</span>
		</div>
	</div>

	<!-- 3D Globe + Signal Analyzer Overlay -->
	<div class="relative mt-2 flex w-full max-w-2xl flex-1 flex-col items-center justify-center">
		<div
			bind:this={globeContainer}
			class="h-[380px] w-full max-w-[460px] cursor-grab active:cursor-grabbing sm:h-[440px]"
		></div>

		<!-- Signal Analyzer Card -->
		<div
			class="pointer-events-none relative z-10 -mt-20 w-full max-w-sm rounded-2xl border border-white/10 bg-[#141419]/80 p-5 shadow-2xl backdrop-blur-md"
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
	</div>
</div>
