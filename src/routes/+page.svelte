<script lang="ts">
	import { onMount } from 'svelte';
	import { radioStore } from '#lib/radio.svelte';
	import HomeView from '#lib/components/HomeView.svelte';
	import SignalsView from '#lib/components/SignalsView.svelte';
	import LibraryView from '#lib/components/LibraryView.svelte';
	import SettingsView from '#lib/components/SettingsView.svelte';
	import MiniPlayer from '#lib/components/MiniPlayer.svelte';
	import BottomNavBar from '#lib/components/BottomNavBar.svelte';

	onMount(() => {
		void radioStore.fetchStations();
		const sharedUuid = new URLSearchParams(window.location.search).get('station');
		if (sharedUuid) {
			void radioStore.playStationByUuid(sharedUuid);
		}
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
		<MiniPlayer />
		<BottomNavBar />
	{/if}
</main>
