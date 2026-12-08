<script lang="ts">
	import { Heart, Radio } from 'lucide-svelte';
	import { radioStore } from '#lib/radio.svelte';

	let activeSubTab = $state<'wishlist' | 'recent'>('wishlist');

	let displayedStations = $derived(
		activeSubTab === 'wishlist' ? radioStore.wishlist : radioStore.history
	);
</script>

<div
	class="mx-auto flex min-h-screen w-full max-w-2xl flex-col px-5 pt-6 pb-36 lg:max-w-7xl lg:px-8 lg:pb-16"
>
	<!-- Header -->
	<header>
		<p class="text-[11px] font-bold tracking-[0.2em] text-[#00FF7F] uppercase">YOUR LIBRARY</p>
		<h1 class="text-[28px] leading-tight font-bold tracking-tight text-white">
			{activeSubTab === 'wishlist' ? 'Radio Wishlist' : 'Recent Signals'}
		</h1>
	</header>

	<!-- Segmented Pill Toggle -->
	<div class="mt-6 flex rounded-full bg-[#141419] p-1 lg:max-w-md">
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
	</div>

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
		<div class="mt-4 divide-y divide-white/[0.04] lg:grid lg:grid-cols-2 lg:gap-x-8 lg:divide-y-0">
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
					</div>
				</div>
			{/each}
		</div>
	{/if}
</div>
