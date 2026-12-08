<script lang="ts">
	import { Play, Pause, X, Heart, Loader2 } from 'lucide-svelte';
	import { radioStore } from '#lib/radio.svelte';
</script>

{#if radioStore.currentStation}
	{@const station = radioStore.currentStation}
	{@const wishlisted = radioStore.isWishlisted(station.stationuuid)}
	<div
		class="fixed bottom-24 left-1/2 z-40 flex w-[calc(100%-2rem)] max-w-md -translate-x-1/2 items-center justify-between gap-3 rounded-2xl border border-white/10 bg-[#141419]/95 px-4 py-3 shadow-2xl backdrop-blur-md"
	>
		<div class="flex min-w-0 flex-1 items-center gap-3">
			<div class="relative flex h-2.5 w-2.5 shrink-0 items-center justify-center">
				{#if radioStore.isPlaying}
					<span
						class="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#00FF7F] opacity-75"
					></span>
				{/if}
				<span
					class="relative inline-flex h-2.5 w-2.5 rounded-full {radioStore.playbackError
						? 'bg-[#FF4B4B]'
						: radioStore.isPlaying
							? 'bg-[#00FF7F]'
							: 'bg-[#888888]'}"
				></span>
			</div>

			<div class="min-w-0 flex-1">
				<p class="truncate text-sm font-semibold text-white">{station.name}</p>
				<p class="truncate text-xs text-[#888888]">
					{#if radioStore.playbackError}
						<span class="text-[#FF4B4B]">{radioStore.playbackError}</span>
					{:else if radioStore.isBuffering}
						Connecting signal...
					{:else if radioStore.isPlaying}
						Live · {station.country || 'Global'}
					{:else}
						Paused · {station.country || 'Global'}
					{/if}
				</p>
			</div>
		</div>

		<div class="flex items-center gap-1.5">
			<button
				type="button"
				onclick={() => radioStore.toggleWishlist(station)}
				class="flex h-9 w-9 cursor-pointer items-center justify-center rounded-full text-[#888888] transition-colors hover:bg-[#1E1E24] hover:text-white"
				aria-label="Toggle wishlist"
			>
				<Heart class="h-4 w-4 {wishlisted ? 'fill-[#00FF7F] text-[#00FF7F]' : ''}" />
			</button>

			<button
				type="button"
				onclick={() => radioStore.togglePlay()}
				class="flex h-9 w-9 cursor-pointer items-center justify-center rounded-full bg-[#00FF7F] text-[#0F0F13] transition-transform active:scale-95"
				aria-label={radioStore.isPlaying ? 'Pause' : 'Play'}
			>
				{#if radioStore.isBuffering}
					<Loader2 class="h-4 w-4 animate-spin" />
				{:else if radioStore.isPlaying}
					<Pause class="h-4 w-4 fill-current" />
				{:else}
					<Play class="ml-0.5 h-4 w-4 fill-current" />
				{/if}
			</button>

			<button
				type="button"
				onclick={() => radioStore.stopPlayback()}
				class="flex h-9 w-9 cursor-pointer items-center justify-center rounded-full text-[#888888] transition-colors hover:bg-[#1E1E24] hover:text-white"
				aria-label="Stop playback"
			>
				<X class="h-4 w-4" />
			</button>
		</div>
	</div>
{/if}
