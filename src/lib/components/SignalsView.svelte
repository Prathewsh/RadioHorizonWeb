<script lang="ts">
	import { Search, Heart, Radio } from 'lucide-svelte';
	import { radioStore } from '#lib/radio.svelte';
	import type { RadioStation } from '#lib/types';

	let searchQuery = $state('');
	let selectedCountry = $state('ALL');

	const priorityCountries = ['India', 'United States', 'United Kingdom', 'Germany', 'France'];

	let countryChips = $derived.by(() => {
		const counts = new Map<string, number>();
		for (const s of radioStore.stations) {
			const c = (s.country || '').trim();
			if (c) counts.set(c, (counts.get(c) || 0) + 1);
		}
		const sorted = [...counts.entries()]
			.sort((a, b) => b[1] - a[1])
			.map(([name]) => name);

		const ordered: string[] = [];
		for (const p of priorityCountries) {
			const match = sorted.find((c) => c.toLowerCase() === p.toLowerCase());
			if (match) ordered.push(match);
		}
		for (const c of sorted) {
			if (!ordered.includes(c)) ordered.push(c);
			if (ordered.length >= 15) break;
		}
		return ['ALL', ...ordered];
	});

	let filteredStations = $derived.by(() => {
		const q = searchQuery.trim().toLowerCase();
		return radioStore.stations.filter((s: RadioStation) => {
			if (!radioStore.matchesPreferences(s)) return false;
			if (
				selectedCountry !== 'ALL' &&
				(s.country || '').toLowerCase() !== selectedCountry.toLowerCase()
			) {
				return false;
			}
			if (q && !s.name.toLowerCase().includes(q) && !(s.tags || '').toLowerCase().includes(q)) {
				return false;
			}
			return true;
		});
	});
</script>

<div class="mx-auto flex min-h-screen w-full max-w-2xl flex-col px-5 pt-6 pb-36 lg:max-w-7xl lg:px-8 lg:pb-16">
	<!-- Header -->
	<header>
		<p class="text-[11px] font-bold tracking-[0.2em] text-[#00FF7F] uppercase">GLOBAL</p>
		<h1 class="text-[28px] leading-tight font-bold tracking-tight text-white">Broadcasters</h1>
	</header>

	<!-- Search Bar -->
	<div class="relative mt-5">
		<Search
			class="pointer-events-none absolute top-1/2 left-4 h-4 w-4 -translate-y-1/2 text-[#666666]"
		/>
		<input
			type="text"
			bind:value={searchQuery}
			placeholder="Search station name..."
			class="w-full rounded-2xl border-none bg-[#1E1E24] py-3.5 pr-4 pl-11 text-sm text-white placeholder-[#666666] focus:ring-1 focus:ring-[#00FF7F] focus:outline-none"
		/>
	</div>

	<!-- Country Filter Chips -->
	<div class="mt-4 flex gap-2.5 overflow-x-auto pb-2">
		{#each countryChips as country (country)}
			{@const isActive = selectedCountry === country}
			<button
				type="button"
				onclick={() => (selectedCountry = country)}
				class="shrink-0 cursor-pointer rounded-full px-4 py-2 text-[11px] font-bold tracking-wider uppercase transition-colors {isActive
					? 'bg-[#00FF7F] text-[#0F0F13]'
					: 'bg-[#1E1E24] text-[#CCCCCC] hover:bg-[#2A2A32]'}"
			>
				{country}
			</button>
		{/each}
	</div>

	<!-- Station List -->
	<div class="mt-3 flex-1 divide-y divide-white/[0.04]">
		{#if radioStore.isLoadingStations && radioStore.stations.length === 0}
			<div class="py-16 text-center text-sm text-[#888888]">Loading global broadcasters...</div>
		{:else if filteredStations.length === 0}
			<div class="py-16 text-center text-sm text-[#888888]">
				No stations match your current filter.
			</div>
		{:else}
			<div class="divide-y divide-white/[0.04] lg:grid lg:grid-cols-2 lg:gap-x-8 lg:divide-y-0">
				{#each filteredStations.slice(0, 120) as station (station.stationuuid)}
				{@const isCurrent = radioStore.currentStation?.stationuuid === station.stationuuid}
				{@const wishlisted = radioStore.isWishlisted(station.stationuuid)}
				<div class="flex items-center justify-between gap-3 py-4">
					<button
						type="button"
						onclick={() => radioStore.playStation(station)}
						class="flex min-w-0 flex-1 cursor-pointer items-center gap-4 text-left"
					>
						<span
							class="h-2 w-2 shrink-0 rounded-full {isCurrent && radioStore.isPlaying
								? 'bg-[#00FF7F] shadow-[0_0_8px_#00FF7F]'
								: isCurrent
									? 'bg-[#00FF7F]'
									: 'bg-[#2A2A32]'}"
						></span>
						<div class="min-w-0 flex-1">
							<p
								class="truncate text-[15px] font-medium {isCurrent
									? 'text-[#00FF7F]'
									: 'text-white'}"
							>
								{station.name}
							</p>
							{#if station.tags}
								<p class="mt-0.5 truncate text-xs text-[#666666]">{station.tags}</p>
							{/if}
						</div>
					</button>

					<div class="flex shrink-0 items-center gap-2">
						<button
							type="button"
							onclick={() => radioStore.toggleWishlist(station)}
							class="flex h-9 w-9 cursor-pointer items-center justify-center rounded-full text-[#444444] transition-colors hover:bg-[#1E1E24] hover:text-white"
							aria-label="Toggle wishlist"
						>
							<Heart class="h-4 w-4 {wishlisted ? 'fill-[#00FF7F] text-[#00FF7F]' : ''}" />
						</button>
						<button
							type="button"
							onclick={() => radioStore.playStation(station)}
							class="flex h-9 w-9 cursor-pointer items-center justify-center rounded-full transition-colors hover:bg-[#1E1E24] {isCurrent
								? 'text-[#00FF7F]'
								: 'text-[#444444] hover:text-white'}"
							aria-label="Play station"
						>
							<Radio class="h-4 w-4" />
						</button>
					</div>
				</div>
				{/each}
			</div>
		{/if}
	</div>
</div>
