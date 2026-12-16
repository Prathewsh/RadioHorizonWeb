<script lang="ts">
	import { ExternalLink, Music2 } from 'lucide-svelte';
	import { radioStore } from '#lib/radio.svelte';
	import { spotifyStore } from '#lib/spotify.svelte';

	const hasSpotifyTrack = $derived(spotifyStore.nowPlaying !== null);

	$effect(() => {
		const station = radioStore.currentStation;
		if (!station || !spotifyStore.enabled || !spotifyStore.isConnected || hasSpotifyTrack) return;

		const request = new AbortController();
		void (async () => {
			const streamUrl = station.url_resolved || station.url;
			const icyTitle = streamUrl
				? await spotifyStore.fetchIcyTitle(streamUrl, request.signal)
				: null;
			const fallbackQuery =
				station.name.replace(/\b(fm|am|hd|radio|live|online)\b/gi, '').trim() || station.name;
			await spotifyStore.searchTrack(icyTitle || fallbackQuery, request.signal);
		})();
		return () => {
			request.abort();
			spotifyStore.isSearching = false;
		};
	});
</script>

{#if spotifyStore.enabled && spotifyStore.isConnected && !(radioStore.activeTab === 'home' && spotifyStore.nowPlaying)}
	<div
		class="fixed bottom-5 left-24 z-30 hidden w-72 items-center gap-3 rounded-2xl border border-white/10 bg-[#141419]/90 p-3 shadow-2xl backdrop-blur-md lg:flex"
	>
		{#if spotifyStore.track}
			{@const track = spotifyStore.track}
			{#if track.artworkUrl}
				<img
					src={track.artworkUrl}
					alt={track.album}
					class="h-11 w-11 shrink-0 rounded-xl object-cover shadow"
				/>
			{:else}
				<div
					class="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-white/5 text-[#1DB954]"
				>
					<Music2 class="h-5 w-5" />
				</div>
			{/if}
			<div class="min-w-0 flex-1">
				<p class="truncate text-xs font-semibold text-white">{track.name}</p>
				<p class="truncate text-[11px] text-[#888888]">{track.artist}</p>
			</div>

			<a
				href={track.spotifyUrl}
				target="_blank"
				rel="external noopener noreferrer"
				class="shrink-0 rounded-lg p-1.5 text-[#888888] transition hover:bg-white/10 hover:text-[#1DB954]"
				title="Open in Spotify"
			>
				<ExternalLink class="h-3.5 w-3.5" />
			</a>
		{:else}
			<div
				class="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#1DB954]/15 text-[#1DB954]"
			>
				<Music2 class="h-5 w-5" />
			</div>
			<div class="min-w-0 flex-1">
				<p class="truncate text-xs font-semibold text-white">
					{radioStore.currentStation ? radioStore.currentStation.name : 'Spotify Connected'}
				</p>
				<p class="truncate text-[11px] text-[#888888]">
					{spotifyStore.isSearching
						? 'Searching Spotify…'
						: radioStore.currentStation
							? 'No Spotify match'
							: 'Select a station to match'}
				</p>
			</div>
		{/if}
	</div>
{/if}
