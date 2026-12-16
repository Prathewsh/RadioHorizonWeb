<script lang="ts">
	import { onMount } from 'svelte';
	import { radioStore } from '#lib/radio.svelte';
	import HomeView from '#lib/components/HomeView.svelte';
	import SignalsView from '#lib/components/SignalsView.svelte';
	import LibraryView from '#lib/components/LibraryView.svelte';
	import SettingsView from '#lib/components/SettingsView.svelte';
	import MiniPlayer from '#lib/components/MiniPlayer.svelte';
	import SpotifyCard from '#lib/components/SpotifyCard.svelte';
	import BottomNavBar from '#lib/components/BottomNavBar.svelte';

	onMount(() => {
		void radioStore.fetchStations();
		const sharedUuid = new URLSearchParams(window.location.search).get('station');
		if (sharedUuid) {
			void radioStore.playStationByUuid(sharedUuid);
		}

		const onKeyDown = (e: KeyboardEvent) => {
			const target = e.target as HTMLElement | null;
			if (
				target &&
				(target.tagName === 'INPUT' ||
					target.tagName === 'TEXTAREA' ||
					target.tagName === 'SELECT' ||
					target.isContentEditable)
			) {
				return;
			}
			if (e.metaKey || e.ctrlKey || e.altKey) return;

			switch (e.key) {
				case ' ':
					e.preventDefault();
					if (radioStore.currentStation) radioStore.togglePlay();
					break;
				case 'r':
				case 'R':
					e.preventDefault();
					radioStore.playRandomStation();
					break;
				case 'm':
				case 'M':
					e.preventDefault();
					radioStore.toggleMute();
					break;
				case 's':
				case 'S':
					e.preventDefault();
					radioStore.stopPlayback();
					break;
				case 'h':
				case 'H':
					e.preventDefault();
					radioStore.toggleHopMode();
					break;
				case 'ArrowUp':
					e.preventDefault();
					radioStore.setVolume(radioStore.volume + 0.05);
					break;
				case 'ArrowDown':
					e.preventDefault();
					radioStore.setVolume(radioStore.volume - 0.05);
					break;
				case '1':
					radioStore.activeTab = 'home';
					break;
				case '2':
					radioStore.activeTab = 'signals';
					break;
				case '3':
					radioStore.activeTab = 'library';
					break;
				case '4':
					radioStore.activeTab = 'settings';
					break;
			}
		};

		window.addEventListener('keydown', onKeyDown);
		return () => window.removeEventListener('keydown', onKeyDown);
	});
</script>

<main
	class="min-h-screen bg-transparent text-white {radioStore.activeTab !== 'settings'
		? 'lg:pl-20'
		: ''}"
>
	{#if radioStore.activeTab === 'home'}
		<HomeView />
	{:else if radioStore.activeTab === 'signals'}
		<SignalsView />
	{:else if radioStore.activeTab === 'library'}
		<LibraryView />
	{:else if radioStore.activeTab === 'settings'}
		<SettingsView />
	{/if}

	{#if radioStore.activeTab !== 'settings'}
		<SpotifyCard />
		<MiniPlayer />
		<BottomNavBar />
	{/if}
</main>
