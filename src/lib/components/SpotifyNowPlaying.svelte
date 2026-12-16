<script lang="ts">
	import { Music2, Pause, Play } from 'lucide-svelte';
	import { spotifyStore } from '#lib/spotify.svelte';

	let clock = $state(Date.now());
	const bars = [
		[30, 0],
		[70, 240],
		[55, 80],
		[85, 330],
		[46, 150],
		[93, 410],
		[64, 40],
		[35, 270],
		[57, 120],
		[91, 370],
		[75, 200],
		[49, 60],
		[83, 310],
		[62, 180],
		[40, 440],
		[29, 100]
	];

	$effect(() => {
		if (spotifyStore.nowPlaying?.playback.paused !== false) return;
		const timer = window.setInterval(() => (clock = Date.now()), 250);
		return () => window.clearInterval(timer);
	});

	function formatTime(milliseconds: number) {
		const seconds = Math.floor(milliseconds / 1000);
		return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
	}
</script>

{#if spotifyStore.nowPlaying}
	{@const { playback, updatedAt } = spotifyStore.nowPlaying}
	{@const track = playback.track_window.current_track}
	{@const artwork = track.album.images[0]?.url}
	{@const position = Math.min(
		playback.duration,
		playback.position + (playback.paused ? 0 : Math.max(0, clock - updatedAt))
	)}
	<section
		aria-label="Spotify now playing"
		class="pointer-events-auto mt-4 w-full max-w-sm rounded-2xl border border-white/10 bg-[#141419] p-4 shadow-2xl lg:mt-0 lg:max-w-none"
	>
		<div class="mb-3 flex items-center justify-between gap-3">
			<h2 class="text-[11px] font-bold tracking-[0.16em] text-[#1ed760] uppercase">Spotify</h2>
			<span class="text-[11px] font-medium text-[#aaa]">
				{playback.paused ? 'Paused' : 'Now playing'}
			</span>
		</div>
		{#if artwork}
			<img
				src={artwork}
				alt=""
				width="320"
				height="320"
				class="aspect-square w-full rounded-xl bg-white/5 object-contain"
			/>
		{:else}
			<div
				class="grid aspect-square w-full place-items-center rounded-xl bg-[#1DB954]/10 text-[#1ed760]"
				aria-hidden="true"
			>
				<Music2 size={52} />
			</div>
		{/if}
		<div class="mt-4 flex items-center gap-3">
			<div class="min-w-0 flex-1">
				<p class="truncate text-lg font-bold text-white" title={track.name}>{track.name}</p>
				<p class="truncate text-sm text-[#bbb]">
					{track.artists.map((artist) => artist.name).join(', ')}
				</p>
				{#if track.album.name && track.album.name !== track.name}
					<p class="mt-0.5 truncate text-xs text-[#999]">{track.album.name}</p>
				{/if}
			</div>
			<button
				type="button"
				aria-label={playback.paused ? 'Resume Spotify' : 'Pause Spotify'}
				disabled={spotifyStore.isStartingPlayback}
				onclick={() => spotifyStore.toggleNowPlaying()}
				class="grid h-11 w-11 shrink-0 cursor-pointer place-items-center rounded-full bg-[#1ed760] text-[#08160d] transition hover:bg-[#4ce780] disabled:opacity-60"
			>
				{#if playback.paused}
					<Play size={19} fill="currentColor" />
				{:else}
					<Pause size={19} fill="currentColor" />
				{/if}
			</button>
		</div>
		{#if playback.duration > 0}
			<progress
				class="mt-4 block h-1.5 w-full overflow-hidden rounded-full"
				value={position}
				max={playback.duration}
				aria-label="Spotify song progress"
			></progress>
			<div class="mt-2 flex justify-between text-xs text-[#aaa] tabular-nums">
				<span>{formatTime(position)}</span>
				<span>{formatTime(playback.duration)}</span>
			</div>
		{/if}

		<div class="mt-4 flex items-center justify-between gap-4 border-t border-white/10 pt-3">
			<span class="text-xs font-medium text-[#aaa]">Playback activity</span>
			<div
				class="flex h-7 items-center gap-[3px]"
				class:playing={!playback.paused}
				aria-hidden="true"
			>
				{#each bars as [height, delay] (delay)}
					<span
						class="activity-bar w-[3px] rounded-full bg-[#1ed760]"
						style:height={`${height}%`}
						style:animation-delay={`-${delay}ms`}
					></span>
				{/each}
			</div>
		</div>
		{#if spotifyStore.playbackMessage}
			<p class="mt-2 text-xs text-[#aaa]" role="status">{spotifyStore.playbackMessage}</p>
		{/if}
	</section>
{/if}

<style>
	progress {
		appearance: none;
		background: #303035;
	}

	progress::-webkit-progress-bar {
		background: #303035;
	}

	progress::-webkit-progress-value {
		background: #1ed760;
		border-radius: 999px;
	}

	progress::-moz-progress-bar {
		background: #1ed760;
		border-radius: 999px;
	}

	.activity-bar {
		transform: scaleY(0.2);
	}

	.playing .activity-bar {
		animation: playback-activity 720ms ease-in-out infinite alternate;
	}

	@keyframes playback-activity {
		from {
			transform: scaleY(0.28);
		}
		to {
			transform: scaleY(1);
		}
	}

	@media (prefers-reduced-motion: reduce) {
		.playing .activity-bar {
			animation: none;
			transform: none;
		}
	}
</style>
