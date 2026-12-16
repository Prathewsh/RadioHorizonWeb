<script lang="ts">
	import { onMount } from 'svelte';
	import { radioStore } from '#lib/radio.svelte';
	import HomeView from '#lib/components/HomeView.svelte';
	import MiniPlayer from '#lib/components/MiniPlayer.svelte';
	import SpotifyCard from '#lib/components/SpotifyCard.svelte';
	import BottomNavBar from '#lib/components/BottomNavBar.svelte';

	const loadTab = {
		signals: () => import('#lib/components/SignalsView.svelte'),
		library: () => import('#lib/components/LibraryView.svelte'),
		settings: () => import('#lib/components/SettingsView.svelte')
	};

	onMount(() => {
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
	{:else}
		{#await loadTab[radioStore.activeTab]()}
			<p class="p-6 text-sm text-[#888888]" role="status">Loading…</p>
		{:then { default: Tab }}
			<Tab />
		{:catch}
			<div class="space-y-3 p-6">
				<p class="text-sm text-[#aaa]" role="alert">This tab could not load.</p>
				<button
					type="button"
					class="text-sm font-semibold text-[#00FF7F] hover:underline"
					onclick={() => window.location.reload()}
				>
					Reload Radio Horizon
				</button>
			</div>
		{/await}
	{/if}

	{#if radioStore.activeTab !== 'settings'}
		<SpotifyCard />
		<MiniPlayer />
		<BottomNavBar />
	{/if}
</main>
