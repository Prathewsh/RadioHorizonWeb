<script lang="ts">
	import SpotifyNowPlaying from '#lib/components/SpotifyNowPlaying.svelte';
	import { radioStore } from '#lib/radio.svelte';
	import { spotifyStore } from '#lib/spotify.svelte';
</script>

{#if radioStore.activeTab === 'home' && spotifyStore.playingUri}
	<div
		class="fixed bottom-5 left-24 z-30 hidden max-h-[calc(100dvh-2.5rem)] w-72 overflow-y-auto lg:block"
	>
		<SpotifyNowPlaying />
	</div>
{/if}
