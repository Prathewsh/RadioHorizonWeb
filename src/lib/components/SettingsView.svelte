<script lang="ts">
	import { ArrowLeft, Check } from 'lucide-svelte';
	import {
		radioStore,
		AVAILABLE_LANGUAGES,
		AVAILABLE_COUNTRIES
	} from '#lib/radio.svelte';
	import type { GlobeVisualMode } from '#lib/types';

	let feedbackMessage = $state<string | null>(null);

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
			subtitle: 'Premium 3D experience. Maximum signal visibility.'
		}
	];

	function showFeedback(msg: string) {
		feedbackMessage = msg;
		setTimeout(() => {
			feedbackMessage = null;
		}, 2200);
	}
</script>

<div class="mx-auto flex min-h-screen w-full max-w-2xl flex-col px-5 pt-6 pb-16 lg:max-w-7xl lg:px-8">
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
					onclick={() => radioStore.setGlobeMode(opt.id)}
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

	<!-- CONTENT FILTER -->
	<section class="mt-8">
		<h2 class="text-[11px] font-bold tracking-[0.18em] text-[#00FF7F] uppercase">
			CONTENT FILTER
		</h2>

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
