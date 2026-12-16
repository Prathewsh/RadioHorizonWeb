<script lang="ts">
	import { onDestroy, untrack } from 'svelte';
	import {
		Heart,
		Radio,
		Plus,
		Trash2,
		BarChart3,
		Play,
		Square,
		Search,
		ExternalLink,
		ArrowLeft
	} from 'lucide-svelte';
	import { radioStore } from '#lib/radio.svelte';
	import { spotifyStore, type SpotifyPlaylist, type SpotifyTrack } from '#lib/spotify.svelte';

	let activeSubTab = $state<'wishlist' | 'recent' | 'custom' | 'stats' | 'spotify'>('wishlist');
	let spotifyQuery = $state('');
	let selectedPlaylist = $state<SpotifyPlaylist | null>(null);
	let searchDebounce: ReturnType<typeof setTimeout> | null = null;
	let spotifySearch: AbortController | undefined;

	function cancelSpotifySearch() {
		if (searchDebounce) clearTimeout(searchDebounce);
		searchDebounce = null;
		spotifySearch?.abort();
	}

	onDestroy(cancelSpotifySearch);

	function runSpotifySearch(value: string) {
		cancelSpotifySearch();
		spotifySearch = new AbortController();
		void spotifyStore.searchTracks(value, spotifySearch.signal);
	}

	$effect(() => {
		if (activeSubTab === 'spotify' && spotifyStore.enabled && spotifyStore.isConnected) {
			untrack(() => void spotifyStore.preparePlayer());
			return cancelSpotifySearch;
		}
	});

	function handleSpotifyInput(value: string) {
		spotifyQuery = value;
		cancelSpotifySearch();
		if (!value.trim()) {
			spotifyStore.searchResults = [];
			return;
		}
		searchDebounce = setTimeout(() => {
			runSpotifySearch(value);
		}, 350);
	}

	let customName = $state('');
	let customUrl = $state('');
	let customCountry = $state('');
	let customTags = $state('');

	let displayedStations = $derived(
		activeSubTab === 'wishlist'
			? radioStore.wishlist
			: activeSubTab === 'recent'
				? radioStore.history
				: radioStore.customStations
	);

	function handleAddCustom(e: SubmitEvent) {
		e.preventDefault();
		if (!customName.trim() || !customUrl.trim()) return;
		radioStore.addCustomStation(customName, customUrl, customCountry, customTags);
		customName = '';
		customUrl = '';
		customCountry = '';
		customTags = '';
	}

	function formatDuration(totalSeconds: number): string {
		const hrs = Math.floor(totalSeconds / 3600);
		const mins = Math.floor((totalSeconds % 3600) / 60);
		const secs = totalSeconds % 60;
		if (hrs > 0) return `${hrs}h ${mins}m`;
		if (mins > 0) return `${mins}m ${secs}s`;
		return `${secs}s`;
	}

	let topCountries = $derived(
		Object.entries(radioStore.stats.countrySeconds)
			.sort((a, b) => b[1] - a[1])
			.slice(0, 5)
	);

	let topGenres = $derived(
		Object.entries(radioStore.stats.genreSeconds)
			.sort((a, b) => b[1] - a[1])
			.slice(0, 5)
	);
</script>

{#snippet spotifyTrackDetails(item: SpotifyTrack)}
	{#if item.artworkUrl}
		<img
			src={item.artworkUrl}
			loading="lazy"
			decoding="async"
			alt=""
			class="h-10 w-10 shrink-0 rounded-lg object-cover"
		/>
	{/if}
	<span class="min-w-0 flex-1">
		<span class="block truncate text-sm font-semibold text-white">{item.name}</span>
		<span class="block truncate text-xs text-[#888888]">{item.artist}</span>
	</span>
{/snippet}

{#snippet spotifyTrackRow(item: SpotifyTrack)}
	{@const fullTrack =
		spotifyStore.playbackStatus === 'ready' &&
		!!item.playbackUri &&
		(!item.previewUrl || item.playbackUri !== spotifyStore.previewFallbackUri)}
	{@const previewPlaying =
		!!item.previewUrl && spotifyStore.previewTrack?.previewUrl === item.previewUrl}
	{@const trackPlaying = !!item.playbackUri && spotifyStore.playingUri === item.playbackUri}
	{@const label = previewPlaying
		? 'Stop preview'
		: trackPlaying
			? 'Pause song'
			: fullTrack
				? 'Play song'
				: 'Play preview'}
	{#if fullTrack || item.previewUrl || trackPlaying}
		<div class="flex items-center gap-2 pr-4">
			<button
				type="button"
				disabled={spotifyStore.isStartingPlayback}
				onclick={() => spotifyStore.playTrack(item)}
				class="flex min-w-0 flex-1 cursor-pointer items-center gap-3 px-4 py-3 text-left transition hover:bg-white/[0.04] disabled:opacity-60"
				aria-label={`${label}: ${item.name}`}
			>
				{@render spotifyTrackDetails(item)}
				<span
					class="flex shrink-0 items-center gap-1.5 rounded-full bg-[#1DB954] px-3 py-1.5 text-xs font-semibold text-black"
				>
					{#if previewPlaying || trackPlaying}
						<Square class="h-3 w-3 fill-current" />
					{:else}
						<Play class="h-3 w-3 fill-current" />
					{/if}
					{label}
				</span>
			</button>
			<a
				href={item.spotifyUrl}
				target="_blank"
				rel="external noopener noreferrer"
				class="rounded-lg p-1.5 text-[#888888] hover:bg-white/10 hover:text-white"
				aria-label={`Open ${item.name} in Spotify`}
				title="Open in Spotify"
			>
				<ExternalLink class="h-4 w-4" />
			</a>
		</div>
	{:else}
		<a
			href={item.spotifyUrl}
			target="_blank"
			rel="external noopener noreferrer"
			class="flex items-center gap-3 px-4 py-3 transition hover:bg-white/[0.04]"
			aria-label={`Open ${item.name} in Spotify`}
		>
			{@render spotifyTrackDetails(item)}
			<span class="flex shrink-0 items-center gap-1.5 text-xs text-[#aaa]">
				<ExternalLink class="h-3.5 w-3.5" />
				<span class="hidden sm:inline">Open in Spotify</span>
			</span>
		</a>
	{/if}
{/snippet}

<div
	class="mx-auto flex min-h-screen w-full max-w-2xl flex-col px-5 pt-6 pb-36 lg:max-w-7xl lg:px-8 lg:pb-16"
>
	<!-- Header -->
	<header>
		<p class="text-[11px] font-bold tracking-[0.2em] text-[#00FF7F] uppercase">YOUR LIBRARY</p>
		<h1 class="text-[28px] leading-tight font-bold tracking-tight text-white">
			{activeSubTab === 'wishlist'
				? 'Radio Wishlist'
				: activeSubTab === 'recent'
					? 'Recent Signals'
					: activeSubTab === 'custom'
						? 'Custom Stations'
						: activeSubTab === 'spotify'
							? 'Spotify'
							: 'Listening Profile'}
		</h1>
	</header>

	<!-- Segmented Pill Toggle -->
	<div class="mt-6 flex rounded-full bg-[#141419] p-1 lg:max-w-xl">
		<button
			type="button"
			onclick={() => (activeSubTab = 'wishlist')}
			class="flex-1 cursor-pointer rounded-full py-2.5 text-xs font-bold tracking-wider uppercase transition-colors {activeSubTab ===
			'wishlist'
				? 'bg-[#00FF7F] text-[#0F0F13]'
				: 'text-[#888888] hover:text-white'}"
		>
			WISHLIST
		</button>
		<button
			type="button"
			onclick={() => (activeSubTab = 'recent')}
			class="flex-1 cursor-pointer rounded-full py-2.5 text-xs font-bold tracking-wider uppercase transition-colors {activeSubTab ===
			'recent'
				? 'bg-[#00FF7F] text-[#0F0F13]'
				: 'text-[#888888] hover:text-white'}"
		>
			RECENT
		</button>
		<button
			type="button"
			onclick={() => (activeSubTab = 'custom')}
			class="flex-1 cursor-pointer rounded-full py-2.5 text-xs font-bold tracking-wider uppercase transition-colors {activeSubTab ===
			'custom'
				? 'bg-[#00FF7F] text-[#0F0F13]'
				: 'text-[#888888] hover:text-white'}"
		>
			CUSTOM
		</button>
		<button
			type="button"
			onclick={() => {
				activeSubTab = 'stats';
				if (spotifyStore.enabled && spotifyStore.isConnected) {
					void spotifyStore.fetchProfile();
				}
			}}
			class="flex-1 cursor-pointer rounded-full py-2.5 text-xs font-bold tracking-wider uppercase transition-colors {activeSubTab ===
			'stats'
				? 'bg-[#00FF7F] text-[#0F0F13]'
				: 'text-[#888888] hover:text-white'}"
		>
			PROFILE
		</button>
		{#if spotifyStore.enabled && spotifyStore.isConnected}
			<button
				type="button"
				onclick={() => {
					activeSubTab = 'spotify';
					if (spotifyStore.playlists.length === 0) void spotifyStore.fetchPlaylists();
				}}
				class="flex-1 cursor-pointer rounded-full py-2.5 text-xs font-bold tracking-wider uppercase transition-colors {activeSubTab ===
				'spotify'
					? 'bg-[#1DB954] text-black'
					: 'text-[#888888] hover:text-white'}"
			>
				SPOTIFY
			</button>
		{/if}
	</div>

	{#if activeSubTab === 'spotify' && !spotifyStore.isConnected}
		<p class="mt-6 text-sm text-[#888888]">
			{spotifyStore.error ?? 'Connect Spotify in Settings.'}
		</p>
	{:else if activeSubTab === 'spotify'}
		<div class="mt-6 space-y-6">
			{#if spotifyStore.playbackMessage}
				<p class="text-xs text-[#aaa]" role="status">
					{spotifyStore.playbackMessage}
				</p>
			{:else if spotifyStore.playbackStatus === 'connecting'}
				<p class="text-xs text-[#aaa]" role="status">Connecting Spotify player…</p>
			{/if}
			{#if spotifyStore.playbackStatus === 'unavailable'}
				<button
					type="button"
					class="cursor-pointer rounded-xl bg-[#1DB954] px-4 py-2 text-xs font-semibold text-black hover:bg-[#1ed760]"
					onclick={() => spotifyStore.login()}
				>
					Reconnect Spotify for playback
				</button>
			{/if}
			<form
				onsubmit={(e) => {
					e.preventDefault();
					runSpotifySearch(spotifyQuery);
				}}
				class="flex gap-2"
			>
				<div class="relative flex-1">
					<Search
						class="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#666666]"
					/>
					<input
						type="text"
						value={spotifyQuery}
						oninput={(e) => handleSpotifyInput(e.currentTarget.value)}
						placeholder="Search Spotify songs…"
						class="w-full rounded-xl border border-white/10 bg-[#141419] py-2.5 pr-4 pl-10 text-sm text-white placeholder-[#666666] focus:border-[#1DB954] focus:outline-none"
					/>
				</div>
				<button
					type="submit"
					class="cursor-pointer rounded-xl bg-[#1DB954] px-4 py-2.5 text-xs font-bold text-black transition hover:bg-[#1ed760]"
				>
					Search
				</button>
			</form>

			{#if spotifyStore.searchResults.length > 0}
				<div class="space-y-2">
					<h2 class="text-xs font-bold tracking-wider text-[#1DB954] uppercase">Search Results</h2>
					<div class="divide-y divide-white/[0.06] rounded-2xl bg-[#141419]">
						{#each spotifyStore.searchResults as item (item.id)}
							{@render spotifyTrackRow(item)}
						{/each}
					</div>
				</div>
			{/if}

			{#if selectedPlaylist}
				<div class="space-y-3">
					<button
						type="button"
						onclick={() => (selectedPlaylist = null)}
						class="flex cursor-pointer items-center gap-2 text-xs font-semibold text-[#1DB954] hover:underline"
					>
						<ArrowLeft class="h-3.5 w-3.5" />
						Back to Playlists
					</button>
					<h2 class="text-base font-bold text-white">{selectedPlaylist.name}</h2>
					{#if spotifyStore.isLoadingPlaylistTracks}
						<p class="text-xs text-[#888888]" role="status">Loading tracks…</p>
					{:else if spotifyStore.playlistTracksError}
						<p class="text-xs text-[#FF4B4B]" role="alert">{spotifyStore.playlistTracksError}</p>
						<a
							href={`https://open.spotify.com/playlist/${selectedPlaylist.id}`}
							target="_blank"
							rel="external noopener noreferrer"
							class="text-xs text-[#1DB954] hover:underline"
						>
							Open playlist in Spotify
						</a>
						<button
							type="button"
							class="text-xs text-[#1DB954] hover:underline"
							onclick={() =>
								selectedPlaylist && spotifyStore.fetchPlaylistTracks(selectedPlaylist.id)}
						>
							Try again
						</button>
					{:else if spotifyStore.playlistTracks.length === 0}
						<p class="text-xs text-[#888888]">This playlist has no available tracks.</p>
					{/if}
					<div class="divide-y divide-white/[0.06] rounded-2xl bg-[#141419]">
						{#each spotifyStore.playlistTracks as item, index (index)}
							{@render spotifyTrackRow(item)}
						{/each}
					</div>
				</div>
			{:else}
				<div class="space-y-3">
					<h2 class="text-xs font-bold tracking-wider text-[#00FF7F] uppercase">Your Playlists</h2>
					{#if spotifyStore.isLoadingPlaylists}
						<p class="text-xs text-[#888888]">Loading playlists…</p>
					{:else if spotifyStore.playlistsError}
						<p class="text-xs text-[#FF4B4B]" role="alert">{spotifyStore.playlistsError}</p>
						<button
							type="button"
							class="text-xs text-[#1DB954] hover:underline"
							onclick={() => spotifyStore.fetchPlaylists()}
						>
							Try again
						</button>
					{:else if spotifyStore.playlists.length === 0}
						<p class="text-xs text-[#888888]">No playlists found.</p>
					{:else}
						<div class="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
							{#each spotifyStore.playlists as pl (pl.id)}
								<button
									type="button"
									onclick={() => {
										selectedPlaylist = pl;
										void spotifyStore.fetchPlaylistTracks(pl.id);
									}}
									class="flex cursor-pointer items-center gap-3 rounded-2xl border border-white/[0.06] bg-[#141419] p-3 text-left transition hover:border-[#1DB954]/50"
								>
									{#if pl.imageUrl}
										<img
											src={pl.imageUrl}
											loading="lazy"
											decoding="async"
											alt={pl.name}
											class="h-12 w-12 shrink-0 rounded-xl object-cover"
										/>
									{:else}
										<div class="h-12 w-12 shrink-0 rounded-xl bg-white/5"></div>
									{/if}
									<div class="min-w-0 flex-1">
										<p class="truncate text-sm font-semibold text-white">{pl.name}</p>
										{#if pl.trackCount !== null}
											<p class="text-xs text-[#888888]">{pl.trackCount} tracks</p>
										{/if}
									</div>
								</button>
							{/each}
						</div>
					{/if}
				</div>
			{/if}
		</div>
	{:else if activeSubTab === 'custom'}
		<form
			onsubmit={handleAddCustom}
			class="mt-6 grid gap-3 rounded-2xl border border-white/[0.06] bg-[#141419] p-4 sm:grid-cols-2"
		>
			<input
				type="text"
				required
				placeholder="Station Name *"
				bind:value={customName}
				class="rounded-xl border border-white/10 bg-[#1E1E24] px-3.5 py-2.5 text-sm text-white placeholder-[#666666] focus:border-[#00FF7F] focus:outline-none"
			/>
			<input
				type="url"
				required
				placeholder="Stream URL (https://...) *"
				bind:value={customUrl}
				class="rounded-xl border border-white/10 bg-[#1E1E24] px-3.5 py-2.5 text-sm text-white placeholder-[#666666] focus:border-[#00FF7F] focus:outline-none"
			/>
			<input
				type="text"
				placeholder="Country (optional)"
				bind:value={customCountry}
				class="rounded-xl border border-white/10 bg-[#1E1E24] px-3.5 py-2.5 text-sm text-white placeholder-[#666666] focus:border-[#00FF7F] focus:outline-none"
			/>
			<div class="flex gap-2">
				<input
					type="text"
					placeholder="Genre / Tags (optional)"
					bind:value={customTags}
					class="min-w-0 flex-1 rounded-xl border border-white/10 bg-[#1E1E24] px-3.5 py-2.5 text-sm text-white placeholder-[#666666] focus:border-[#00FF7F] focus:outline-none"
				/>
				<button
					type="submit"
					class="flex shrink-0 cursor-pointer items-center gap-1.5 rounded-xl bg-[#00FF7F] px-4 py-2.5 text-xs font-bold text-[#0F0F13] transition-opacity hover:opacity-90"
				>
					<Plus class="h-4 w-4" />
					<span>Add</span>
				</button>
			</div>
		</form>
	{/if}

	{#if activeSubTab === 'stats'}
		{#if spotifyStore.enabled && spotifyStore.isConnected && spotifyStore.profile}
			{@const profile = spotifyStore.profile}
			<div
				class="mt-6 flex items-center justify-between gap-4 rounded-2xl border border-[#1DB954]/25 bg-[#141419] p-4"
			>
				<div class="flex items-center gap-3.5">
					{#if profile.avatarUrl}
						<img
							src={profile.avatarUrl}
							alt={profile.displayName}
							class="h-12 w-12 rounded-full object-cover"
						/>
					{:else}
						<div
							class="flex h-12 w-12 items-center justify-center rounded-full bg-[#1DB954]/20 text-sm font-bold text-[#1DB954]"
						>
							{profile.displayName.slice(0, 2).toUpperCase()}
						</div>
					{/if}
					<div>
						<p class="text-[11px] font-bold tracking-wider text-[#1DB954] uppercase">
							SPOTIFY PROFILE
						</p>
						<p class="text-base font-bold text-white">{profile.displayName}</p>
						<p class="text-xs text-[#888888]">{profile.followers.toLocaleString()} followers</p>
					</div>
				</div>

				<a
					href={profile.profileUrl}
					target="_blank"
					rel="external noopener noreferrer"
					class="flex items-center gap-1.5 rounded-xl border border-white/10 bg-[#1E1E24] px-3.5 py-2 text-xs font-semibold text-white transition hover:border-[#1DB954]/50 hover:text-[#1DB954]"
				>
					Open
					<ExternalLink class="h-3.5 w-3.5" />
				</a>
			</div>
		{/if}
		<div class="mt-6 grid gap-4 sm:grid-cols-3">
			<div class="rounded-2xl border border-white/[0.06] bg-[#141419] p-5">
				<div class="flex items-center justify-between">
					<p class="text-[11px] font-bold tracking-[0.16em] text-[#00FF7F] uppercase">
						TOTAL LISTENING
					</p>
					<BarChart3 class="h-4 w-4 text-[#00FF7F]" />
				</div>
				<p class="mt-2 text-2xl font-bold text-white">
					{formatDuration(radioStore.stats.totalSeconds)}
				</p>
				<button
					type="button"
					onclick={() => radioStore.resetStats()}
					class="mt-3 cursor-pointer text-[11px] font-semibold text-[#888888] underline hover:text-white"
				>
					Reset Stats
				</button>
			</div>

			<div class="rounded-2xl border border-white/[0.06] bg-[#141419] p-5">
				<p class="text-[11px] font-bold tracking-[0.16em] text-[#00FF7F] uppercase">
					TOP COUNTRIES
				</p>
				{#if topCountries.length === 0}
					<p class="mt-2 text-xs text-[#666666]">Listen to stations to track countries.</p>
				{:else}
					<ul class="mt-2.5 space-y-1.5">
						{#each topCountries as [country, secs] (country)}
							<li class="flex items-center justify-between text-xs">
								<span class="truncate text-white">{country}</span>
								<span class="text-[#888888]">{formatDuration(secs)}</span>
							</li>
						{/each}
					</ul>
				{/if}
			</div>

			<div class="rounded-2xl border border-white/[0.06] bg-[#141419] p-5">
				<p class="text-[11px] font-bold tracking-[0.16em] text-[#00FF7F] uppercase">TOP GENRES</p>
				{#if topGenres.length === 0}
					<p class="mt-2 text-xs text-[#666666]">Listen to stations to track genres.</p>
				{:else}
					<ul class="mt-2.5 space-y-1.5">
						{#each topGenres as [genre, secs] (genre)}
							<li class="flex items-center justify-between text-xs">
								<span class="truncate text-white capitalize">{genre}</span>
								<span class="text-[#888888]">{formatDuration(secs)}</span>
							</li>
						{/each}
					</ul>
				{/if}
			</div>
		</div>
	{:else}
		<!-- Content -->
		{#if displayedStations.length === 0}
			<div class="flex flex-1 flex-col items-center justify-center py-24 text-center">
				<p class="text-base font-medium text-[#888888]">
					{activeSubTab === 'wishlist' ? 'Your wishlist is empty' : 'No recent signals'}
				</p>
				<p class="mt-1.5 text-xs text-[#555555]">
					{activeSubTab === 'wishlist'
						? 'Save stations to find them later'
						: 'Stations you tune into will appear here'}
				</p>
			</div>
		{:else}
			<div
				class="mt-4 divide-y divide-white/[0.04] lg:grid lg:grid-cols-2 lg:gap-x-8 lg:divide-y-0"
			>
				{#each displayedStations as station (station.stationuuid)}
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
								<p class="mt-0.5 truncate text-xs text-[#666666]">
									{station.country || 'Global'}
								</p>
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
							{#if activeSubTab === 'custom'}
								<button
									type="button"
									onclick={() => radioStore.removeCustomStation(station.stationuuid)}
									class="flex h-9 w-9 cursor-pointer items-center justify-center rounded-full text-[#444444] transition-colors hover:bg-[#1E1E24] hover:text-[#FF4B4B]"
									aria-label="Delete custom station"
								>
									<Trash2 class="h-4 w-4" />
								</button>
							{/if}
						</div>
					</div>
				{/each}
			</div>
		{/if}
	{/if}
</div>
