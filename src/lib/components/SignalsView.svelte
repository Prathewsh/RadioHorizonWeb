<script lang="ts">
	import { untrack } from 'svelte';
	import { SvelteMap, SvelteURLSearchParams } from 'svelte/reactivity';
	import { Search, Heart, Radio } from 'lucide-svelte';
	import {
		appendUniqueStations,
		applyStationPreferences,
		fetchSignalsPage,
		matchesCountry,
		radioStore
	} from '#lib/radio.svelte';
	import type { RadioStation } from '#lib/types';

	let searchQuery = $state('');
	let selectedCountry = $state('ALL');

	const MOOD_PRESETS: { label: string; gradient: string }[] = [
		{ label: 'Lo-Fi', gradient: 'from-indigo-600 to-purple-700' },
		{ label: 'Jazz', gradient: 'from-amber-600 to-orange-700' },
		{ label: 'News', gradient: 'from-rose-600 to-red-700' },
		{ label: 'Classical', gradient: 'from-emerald-600 to-teal-700' },
		{ label: 'Ambient', gradient: 'from-cyan-600 to-blue-700' },
		{ label: 'Rock', gradient: 'from-pink-600 to-rose-700' },
		{ label: 'Electronic', gradient: 'from-violet-600 to-fuchsia-700' }
	];

	let query = $derived(searchQuery.trim());
	let usesFilteredDirectory = $derived(
		Boolean(
			query ||
			selectedCountry !== 'ALL' ||
			radioStore.settings.preferredCountries.length ||
			radioStore.settings.preferredLanguages.length
		)
	);
	let searchRequest: AbortController | undefined;
	let searchFilters: URLSearchParams[] = [];
	let searchStations = $state<RadioStation[]>([]);
	let searchOffsets = $state<(number | null)[]>([]);
	let searchLoading = $state(false);
	let searchError = $state<string | null>(null);
	let loading = $derived(usesFilteredDirectory ? searchLoading : radioStore.isLoadingDirectory);
	let error = $derived(usesFilteredDirectory ? searchError : radioStore.directoryError);
	let hasMore = $derived(
		usesFilteredDirectory
			? searchOffsets.some((offset) => offset !== null)
			: radioStore.directoryHasMore
	);

	$effect(() => {
		const term = query;
		const { preferredCountries, preferredLanguages } = radioStore.settings;
		const countries =
			selectedCountry === 'ALL'
				? preferredCountries.length
					? [...preferredCountries]
					: ['']
				: [selectedCountry];
		const languages = preferredLanguages.length ? [...preferredLanguages] : [''];
		searchStations = [];
		searchOffsets = [];
		searchError = null;
		searchLoading = usesFilteredDirectory;
		if (!usesFilteredDirectory) {
			untrack(() => {
				if (!radioStore.directoryStations.length) void radioStore.loadMoreSignals();
			});
			return;
		}

		const fields = term ? ['name', 'tag'] : [''];
		searchFilters = countries.flatMap((country) =>
			languages.flatMap((language) =>
				fields.map((field) => {
					const filters = new SvelteURLSearchParams();
					if (field) filters.set(field, term);
					applyStationPreferences(filters, country, language);
					return filters;
				})
			)
		);
		searchOffsets = searchFilters.map(() => 0);
		const request = new AbortController();
		searchRequest = request;
		const timer = setTimeout(() => void loadSearchPage(request), term ? 250 : 0);
		return () => {
			clearTimeout(timer);
			request.abort();
		};
	});

	async function loadSearchPage(request: AbortController) {
		searchLoading = true;
		searchError = null;
		try {
			const pages = await Promise.allSettled(
				searchFilters.map(async (filters, index) => {
					const offset = searchOffsets[index];
					return offset === null ? null : fetchSignalsPage(offset, filters, request.signal);
				})
			);
			if (request.signal.aborted) return;
			const incoming: RadioStation[] = [];
			searchOffsets = pages.map((result, index) => {
				if (result.status === 'rejected') {
					searchError = 'Some station results could not be loaded.';
					return searchOffsets[index];
				}
				if (result.value) incoming.push(...result.value.stations);
				return result.value?.nextOffset ?? null;
			});
			searchStations = appendUniqueStations(searchStations, incoming);
		} finally {
			if (!request.signal.aborted) searchLoading = false;
		}
	}

	function loadMore() {
		if (loading) return;
		if (usesFilteredDirectory && searchRequest) {
			void loadSearchPage(searchRequest);
		} else {
			void radioStore.loadMoreSignals();
		}
	}

	const priorityCountries = ['United States', 'United Kingdom', 'Germany', 'France'];

	let countryChips = $derived.by(() => {
		const counts = new SvelteMap<string, number>();
		for (const s of [...radioStore.directoryStations, ...searchStations]) {
			const c = (s.country || '').trim();
			if (c) counts.set(c, (counts.get(c) || 0) + 1);
		}
		const sorted = [...counts.entries()].sort((a, b) => b[1] - a[1]).map(([name]) => name);

		const ordered = [...new Set(['India', ...radioStore.settings.preferredCountries])];
		for (const p of priorityCountries) {
			const match = sorted.find((c) => c.toLowerCase() === p.toLowerCase());
			if (match && !ordered.includes(match)) ordered.push(match);
		}
		for (const c of sorted) {
			if (!ordered.some((country) => country.toLowerCase() === c.toLowerCase())) ordered.push(c);
			if (ordered.length >= 15) break;
		}
		if (selectedCountry !== 'ALL' && !ordered.includes(selectedCountry)) {
			ordered.push(selectedCountry);
		}
		return ['ALL', ...ordered];
	});

	let filteredStations = $derived.by(() => {
		const stations = usesFilteredDirectory ? searchStations : radioStore.directoryStations;
		return stations.filter((s) => {
			if (!radioStore.matchesPreferences(s)) return false;
			if (selectedCountry !== 'ALL' && !matchesCountry(s, selectedCountry)) {
				return false;
			}
			return true;
		});
	});
</script>

<div
	class="mx-auto flex min-h-screen w-full max-w-2xl flex-col px-5 pt-6 pb-36 lg:max-w-7xl lg:px-8 lg:pb-16"
>
	<!-- Header -->
	<header>
		<p class="text-[11px] font-bold tracking-[0.2em] text-[#00FF7F] uppercase">GLOBAL</p>
		<h1 class="text-[28px] leading-tight font-bold tracking-tight text-white">Broadcasters</h1>
	</header>

	<!-- Curated Moods / Vibes (Spotify-style Cards) -->
	<div class="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-4 lg:grid-cols-7">
		{#each MOOD_PRESETS as mood (mood.label)}
			{@const active = searchQuery.trim().toLowerCase() === mood.label.toLowerCase()}
			<button
				type="button"
				onclick={() => (searchQuery = active ? '' : mood.label)}
				class="relative flex h-16 cursor-pointer items-end overflow-hidden rounded-xl bg-gradient-to-br {mood.gradient} p-3 text-left transition-transform active:scale-[0.98] {active
					? 'ring-2 ring-[#00FF7F] ring-offset-2 ring-offset-[#03050a]'
					: 'opacity-90 hover:opacity-100'}"
			>
				{#if mood.label === 'News'}
					<span
						class="absolute top-2.5 right-2.5 flex items-center gap-1 rounded-full bg-black/35 px-2 py-0.5 text-[9px] font-bold tracking-wider text-white uppercase backdrop-blur-sm"
					>
						<span class="relative flex h-1.5 w-1.5">
							<span
								class="absolute inline-flex h-full w-full animate-ping rounded-full bg-red-400 opacity-75"
							></span>
							<span class="relative inline-flex h-1.5 w-1.5 rounded-full bg-red-500"></span>
						</span>
						LIVE
					</span>
				{/if}
				<span class="text-sm font-bold tracking-tight text-white drop-shadow">{mood.label}</span>
			</button>
		{/each}
	</div>

	<!-- Search & Country Filter -->
	<div class="mt-5 flex flex-col gap-3 sm:flex-row sm:items-center">
		<div class="relative flex-1">
			<Search
				class="pointer-events-none absolute top-1/2 left-4 h-4 w-4 -translate-y-1/2 text-[#666666]"
			/>
			<input
				type="text"
				bind:value={searchQuery}
				placeholder="Search stations by name or tag..."
				class="w-full rounded-2xl border-none bg-[#1E1E24] py-3.5 pr-4 pl-11 text-sm text-white placeholder-[#666666] focus:ring-1 focus:ring-[#00FF7F] focus:outline-none"
			/>
		</div>
		<select
			bind:value={selectedCountry}
			aria-label="Filter by country"
			class="cursor-pointer rounded-2xl border-none bg-[#1E1E24] px-4 py-3.5 text-xs font-bold tracking-wider text-white uppercase focus:ring-1 focus:ring-[#00FF7F] focus:outline-none sm:w-56"
		>
			{#each countryChips as country (country)}
				<option value={country} class="bg-[#141419] text-white">
					{country === 'ALL' ? 'All Countries' : country}
				</option>
			{/each}
		</select>
	</div>

	<!-- Station List -->
	<div class="mt-3 flex-1 divide-y divide-white/[0.04]">
		{#if loading && filteredStations.length === 0}
			<div class="py-16 text-center text-sm text-[#888888]">
				{query ? 'Searching radio signals…' : 'Loading global broadcasters…'}
			</div>
		{:else if filteredStations.length === 0 && !error}
			<div class="py-16 text-center text-sm text-[#888888]">
				{hasMore ? 'No loaded signals match your filters.' : 'No signals match your filters.'}
			</div>
		{:else if filteredStations.length > 0}
			<div class="divide-y divide-white/[0.04] lg:grid lg:grid-cols-2 lg:gap-x-8 lg:divide-y-0">
				{#each filteredStations as station (station.stationuuid)}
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

	{#if hasMore}
		<div class="mt-5 flex flex-col items-center gap-3">
			{#if error}
				<p role="alert" class="text-sm text-[#FF9999]">{error}</p>
			{/if}
			<button
				type="button"
				onclick={loadMore}
				disabled={loading}
				class="w-55 max-w-full cursor-pointer rounded-[20px] bg-[#151517] px-5 py-4 text-sm font-semibold tracking-[0.12em] text-[#00FF7F] uppercase transition-colors hover:bg-[#202024] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#00FF7F] disabled:cursor-wait disabled:opacity-60"
			>
				{loading ? 'Loading signals…' : error ? 'Try again' : 'Load more signals'}
			</button>
		</div>
	{/if}
</div>
