<script lang="ts">
	import { ArrowLeft, Check, Download } from 'lucide-svelte';
	import { radioStore, AVAILABLE_LANGUAGES, AVAILABLE_COUNTRIES } from '#lib/radio.svelte';
	import { spotifyStore } from '#lib/spotify.svelte';
	import type { GlobeVisualMode } from '#lib/types';

	let feedbackMessage = $state<string | null>(null);
	let fidelityDialog: HTMLDialogElement | undefined = $state();

	const globeOptions: { id: GlobeVisualMode; title: string; subtitle: string }[] = [
		{
			id: 'performance',
			title: 'Performance',
			subtitle: 'Optimized for older devices. Fewer signal nodes.'
		},
		{
			id: 'balanced',
			title: 'Balanced',
			subtitle: 'Recommended for most devices. Standard detail.'
		},
		{
			id: 'high_fidelity',
			title: 'High Fidelity',
			subtitle: 'Show every station with map coordinates.'
		}
	];

	function showFeedback(msg: string) {
		feedbackMessage = msg;
		setTimeout(() => {
			feedbackMessage = null;
		}, 2200);
	}

	function selectGlobeMode(mode: GlobeVisualMode) {
		if (radioStore.settings.globeMode === mode) return;
		if (mode === 'high_fidelity') {
			fidelityDialog?.showModal();
			return;
		}
		radioStore.setGlobeMode(mode);
	}
</script>

<div
	class="mx-auto flex min-h-screen w-full max-w-2xl flex-col px-5 pt-6 pb-16 lg:max-w-7xl lg:px-8"
>
	<!-- Header -->
	<header class="flex items-center gap-4">
		<button
			type="button"
			onclick={() => (radioStore.activeTab = 'home')}
			class="flex h-10 w-10 cursor-pointer items-center justify-center rounded-xl bg-[#1E1E24] text-white transition-colors hover:bg-[#2A2A32]"
			aria-label="Back to Home"
		>
			<ArrowLeft class="h-5 w-5" />
		</button>
		<h1 class="text-xl font-bold text-white">Preferences</h1>
	</header>

	{#if feedbackMessage}
		<div
			class="mt-4 rounded-xl border border-[#00FF7F]/30 bg-[#0a1c11] px-4 py-2.5 text-xs font-medium text-[#00FF7F]"
		>
			{feedbackMessage}
		</div>
	{/if}

	<!-- GLOBE VISUALS -->
	<section class="mt-8">
		<h2 class="text-[11px] font-bold tracking-[0.18em] text-[#00FF7F] uppercase">GLOBE VISUALS</h2>
		<div class="mt-3 divide-y divide-white/[0.06] rounded-2xl bg-[#141419]">
			{#each globeOptions as opt (opt.id)}
				{@const selected = radioStore.settings.globeMode === opt.id}
				<button
					type="button"
					onclick={() => selectGlobeMode(opt.id)}
					class="flex w-full cursor-pointer items-center justify-between gap-4 px-5 py-4 text-left transition-colors hover:bg-white/[0.02]"
				>
					<div>
						<p class="text-[15px] font-semibold text-white">{opt.title}</p>
						<p class="mt-0.5 text-xs text-[#666666]">{opt.subtitle}</p>
					</div>
					<span
						class="flex h-6 w-6 shrink-0 items-center justify-center rounded-full {selected
							? 'bg-[#00FF7F] text-[#0F0F13]'
							: 'bg-[#2A2A32]'}"
					>
						{#if selected}
							<Check class="h-3.5 w-3.5 stroke-[3]" />
						{/if}
					</span>
				</button>
			{/each}
		</div>
	</section>

	<!-- SPOTIFY -->
	<section class="mt-8">
		<h2 class="text-[11px] font-bold tracking-[0.18em] text-[#00FF7F] uppercase">SPOTIFY</h2>
		<div class="mt-3 divide-y divide-[#1E1E24] rounded-2xl bg-[#141419]">
			<button
				type="button"
				role="switch"
				aria-checked={spotifyStore.enabled}
				aria-labelledby="spotify-features-label"
				aria-describedby="spotify-features-description"
				onclick={() => spotifyStore.toggleEnabled()}
				class="flex w-full cursor-pointer items-center justify-between gap-4 px-5 py-4 text-left transition-colors hover:bg-white/[0.02]"
			>
				<div>
					<p id="spotify-features-label" class="text-[15px] font-semibold text-white">
						Enable Spotify Features
					</p>
					<p id="spotify-features-description" class="mt-0.5 text-xs text-[#666666]">
						Sign in to browse playlists, search songs, and play music. Full songs require Spotify
						Premium.
					</p>
				</div>
				<span
					aria-hidden="true"
					class="relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors {spotifyStore.enabled
						? 'bg-[#00FF7F]'
						: 'bg-[#2A2A32]'}"
				>
					<span
						class="inline-block h-5 w-5 rounded-full bg-white shadow transition-transform {spotifyStore.enabled
							? 'translate-x-5.5'
							: 'translate-x-0.5'}"
					></span>
				</span>
			</button>

			{#if spotifyStore.enabled}
				<div class="flex items-center justify-between gap-4 px-5 py-4">
					<div>
						<p class="text-[15px] font-semibold text-white">Spotify Account</p>
						<p class="mt-0.5 text-xs text-[#666666]">
							{#if spotifyStore.error}
								<span class="text-[#FF4B4B]">{spotifyStore.error}</span>
							{:else if spotifyStore.isConnected}
								Connected to Spotify.
							{:else}
								Sign in with Spotify to use these features.
							{/if}
						</p>
					</div>
					{#if spotifyStore.isConnected}
						<button
							type="button"
							onclick={() => spotifyStore.logout()}
							class="shrink-0 cursor-pointer rounded-xl border border-white/10 bg-[#1E1E24] px-4 py-2 text-xs font-semibold text-white transition hover:bg-[#2A2A32]"
						>
							Disconnect
						</button>
					{:else}
						<button
							type="button"
							onclick={() => spotifyStore.login()}
							class="shrink-0 cursor-pointer rounded-xl bg-[#1DB954] px-4 py-2 text-xs font-semibold text-black transition hover:bg-[#1ed760]"
						>
							Sign in with Spotify
						</button>
					{/if}
				</div>
			{/if}
		</div>
	</section>

	<!-- HOP MODE -->
	<section class="mt-8">
		<h2 class="text-[11px] font-bold tracking-[0.18em] text-[#00FF7F] uppercase">HOP MODE</h2>
		<div class="mt-3 rounded-2xl bg-[#141419]">
			<button
				type="button"
				onclick={() => radioStore.toggleHopMode()}
				class="flex w-full cursor-pointer items-center justify-between gap-4 px-5 py-4 text-left transition-colors hover:bg-white/[0.02]"
			>
				<div>
					<p class="text-[15px] font-semibold text-white">Constellation Arcs</p>
					<p class="mt-0.5 text-xs text-[#666666]">
						Draw arcs on the globe to stations sharing genres or languages.
					</p>
				</div>
				<span
					role="switch"
					aria-checked={Boolean(radioStore.settings.hopMode)}
					class="relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors {radioStore
						.settings.hopMode
						? 'bg-[#00FF7F]'
						: 'bg-[#2A2A32]'}"
				>
					<span
						class="inline-block h-5 w-5 rounded-full bg-white shadow transition-transform {radioStore
							.settings.hopMode
							? 'translate-x-5.5'
							: 'translate-x-0.5'}"
					></span>
				</span>
			</button>
			<button
				type="button"
				onclick={() => radioStore.toggleGlobeGlow()}
				class="flex w-full cursor-pointer items-center justify-between gap-4 border-t border-[#1E1E24] px-5 py-4 text-left transition-colors hover:bg-white/[0.02]"
			>
				<div>
					<p class="text-[15px] font-semibold text-white">Atmosphere Glow</p>
					<p class="mt-0.5 text-xs text-[#666666]">Show radial emerald glow around the globe.</p>
				</div>
				<span
					role="switch"
					aria-checked={Boolean(radioStore.settings.globeGlow)}
					class="relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors {radioStore
						.settings.globeGlow
						? 'bg-[#00FF7F]'
						: 'bg-[#2A2A32]'}"
				>
					<span
						class="inline-block h-5 w-5 rounded-full bg-white shadow transition-transform {radioStore
							.settings.globeGlow
							? 'translate-x-5.5'
							: 'translate-x-0.5'}"
					></span>
				</span>
			</button>
		</div>
	</section>

	<!-- CONTENT FILTER -->
	<section class="mt-8">
		<h2 class="text-[11px] font-bold tracking-[0.18em] text-[#00FF7F] uppercase">CONTENT FILTER</h2>

		<p class="mt-4 text-[11px] font-semibold tracking-[0.14em] text-[#888888] uppercase">
			PREFERRED LANGUAGES
		</p>
		<div class="mt-2.5 flex flex-wrap gap-2">
			{#each AVAILABLE_LANGUAGES as lang (lang)}
				{@const active = radioStore.settings.preferredLanguages.includes(lang)}
				<button
					type="button"
					onclick={() => radioStore.togglePreferredLanguage(lang)}
					class="cursor-pointer rounded-full px-4 py-2 text-xs font-medium transition-colors {active
						? 'bg-[#00FF7F] font-semibold text-[#0F0F13]'
						: 'bg-[#141419] text-[#CCCCCC] hover:bg-[#1E1E24]'}"
				>
					{lang}
				</button>
			{/each}
		</div>

		<p class="mt-6 text-[11px] font-semibold tracking-[0.14em] text-[#888888] uppercase">
			PREFERRED COUNTRIES
		</p>
		<div class="mt-2.5 flex flex-wrap gap-2">
			{#each AVAILABLE_COUNTRIES as country (country)}
				{@const active = radioStore.settings.preferredCountries.includes(country)}
				<button
					type="button"
					onclick={() => radioStore.togglePreferredCountry(country)}
					class="cursor-pointer rounded-full px-4 py-2 text-xs font-medium transition-colors {active
						? 'bg-[#00FF7F] font-semibold text-[#0F0F13]'
						: 'bg-[#141419] text-[#CCCCCC] hover:bg-[#1E1E24]'}"
				>
					{country}
				</button>
			{/each}
		</div>
	</section>

	<!-- ANDROID APP -->
	<section class="mt-8">
		<h2 class="text-[11px] font-bold tracking-[0.18em] text-[#00FF7F] uppercase">MOBILE APP</h2>
		<a
			href="https://github.com/Prathewsh/RadioHorizon/releases"
			target="_blank"
			rel="noopener noreferrer"
			class="mt-3 flex w-full items-center justify-between gap-4 rounded-2xl bg-[#141419] px-5 py-4 transition-colors hover:bg-white/[0.04]"
		>
			<div>
				<p class="text-[15px] font-semibold text-white">Download Android App</p>
				<p class="mt-0.5 text-xs text-[#666666]">Get the latest APK from GitHub Releases</p>
			</div>
			<Download class="h-5 w-5 shrink-0 text-[#00FF7F]" />
		</a>
	</section>

	<!-- DANGER ZONE -->
	<section class="mt-8">
		<h2 class="text-[11px] font-bold tracking-[0.18em] text-[#FF4B4B] uppercase">DANGER ZONE</h2>
		<div class="mt-3 divide-y divide-white/[0.06] rounded-2xl bg-[#141419]">
			<button
				type="button"
				onclick={() => {
					radioStore.clearWishlist();
					showFeedback('Wishlist cleared');
				}}
				class="w-full cursor-pointer px-5 py-4 text-left transition-colors hover:bg-white/[0.02]"
			>
				<p class="text-[15px] font-semibold text-[#FF4B4B]">Clear Wishlist</p>
				<p class="mt-0.5 text-xs text-[#666666]">Delete all saved radio stations</p>
			</button>

			<button
				type="button"
				onclick={() => {
					radioStore.clearHistory();
					showFeedback('Tuning history cleared');
				}}
				class="w-full cursor-pointer px-5 py-4 text-left transition-colors hover:bg-white/[0.02]"
			>
				<p class="text-[15px] font-semibold text-[#FF4B4B]">Clear Tuning History</p>
				<p class="mt-0.5 text-xs text-[#666666]">Wipe your recently played list</p>
			</button>

			<button
				type="button"
				onclick={() => {
					radioStore.resetAllData();
					showFeedback('All app data reset');
				}}
				class="w-full cursor-pointer px-5 py-4 text-left transition-colors hover:bg-white/[0.02]"
			>
				<p class="text-[15px] font-semibold text-[#FF4B4B]">Reset All App Data</p>
				<p class="mt-0.5 text-xs text-[#666666]">Clear wishlist, history, and cache</p>
			</button>
		</div>
	</section>
</div>

<dialog
	bind:this={fidelityDialog}
	aria-labelledby="fidelity-dialog-title"
	aria-describedby="fidelity-dialog-description"
	class="m-auto w-[calc(100%-2.5rem)] max-w-sm rounded-2xl border border-white/10 bg-[#141419] p-5 text-white shadow-2xl backdrop:bg-black/60"
>
	<h2 id="fidelity-dialog-title" class="text-lg font-bold">Enable High Fidelity?</h2>
	<p id="fidelity-dialog-description" class="mt-2 text-sm text-[#B0B0B0]">
		High Fidelity loads every station with map coordinates. Loading may take longer, and the globe
		may run more slowly, especially on older devices.
	</p>
	<form method="dialog" class="mt-5 flex flex-wrap justify-end gap-2">
		<button
			type="submit"
			class="cursor-pointer rounded-full bg-[#24242C] px-4 py-2 text-sm font-semibold text-white hover:bg-[#303039]"
		>
			Cancel
		</button>
		<button
			type="submit"
			onclick={() => radioStore.setGlobeMode('high_fidelity')}
			class="cursor-pointer rounded-full bg-[#00FF7F] px-4 py-2 text-sm font-semibold text-[#0F0F13] hover:bg-[#36FF9B]"
		>
			Enable High Fidelity
		</button>
	</form>
</dialog>
