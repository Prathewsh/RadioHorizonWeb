<script lang="ts">
	import { Home, Radio, Heart, Globe, Settings, Star, Download, Orbit } from 'lucide-svelte';
	import { radioStore } from '#lib/radio.svelte';
	import logo from '#lib/assets/logo.png';
	import type { ActiveTab } from '#lib/types';

	const tabs: { id: ActiveTab; label: string }[] = [
		{ id: 'home', label: 'HOME' },
		{ id: 'signals', label: 'SIGNALS' },
		{ id: 'library', label: 'LIBRARY' }
	];
</script>

<!-- Mobile: Floating Bottom Pill -->
<nav
	class="fixed bottom-5 left-1/2 z-40 flex w-[calc(100%-2rem)] max-w-md -translate-x-1/2 items-center justify-around rounded-full border border-white/10 bg-[#1E1E24]/95 px-4 py-2.5 shadow-2xl backdrop-blur-md lg:hidden"
	aria-label="Primary Navigation"
>
	{#each tabs as tab (tab.id)}
		{@const isActive = radioStore.activeTab === tab.id}
		<button
			type="button"
			onclick={() => (radioStore.activeTab = tab.id)}
			class="flex flex-1 cursor-pointer flex-col items-center justify-center gap-1 py-1 transition-colors"
		>
			{#if tab.id === 'home'}
				<Home class="h-5 w-5 {isActive ? 'text-[#00FF7F]' : 'text-[#888888]'}" />
			{:else if tab.id === 'signals'}
				<Radio class="h-5 w-5 {isActive ? 'text-[#00FF7F]' : 'text-[#888888]'}" />
			{:else}
				<Heart class="h-5 w-5 {isActive ? 'text-[#00FF7F]' : 'text-[#888888]'}" />
			{/if}
			<span
				class="text-[10px] font-bold tracking-wider {isActive
					? 'text-[#00FF7F]'
					: 'text-[#888888]'}"
			>
				{tab.label}
			</span>
		</button>
	{/each}
</nav>

<!-- Desktop: Left Sidebar Rail -->
<aside
	class="fixed top-0 left-0 z-40 hidden h-screen w-20 flex-col items-center border-r border-white/[0.06] bg-[#141419] py-6 lg:flex"
	aria-label="Desktop Navigation"
>
	<div class="flex h-11 w-11 items-center justify-center overflow-hidden rounded-full">
		<img src={logo} alt="Radio Horizon" class="h-full w-full object-cover" />
	</div>

	<nav class="mt-10 flex w-full flex-col items-center gap-3 px-2.5">
		{#each tabs as tab (tab.id)}
			{@const isActive = radioStore.activeTab === tab.id}
			<button
				type="button"
				onclick={() => (radioStore.activeTab = tab.id)}
				class="flex w-full cursor-pointer flex-col items-center justify-center gap-1.5 rounded-2xl py-3 transition-colors {isActive
					? 'bg-[#0a1c11] text-[#00FF7F]'
					: 'text-[#888888] hover:bg-[#1E1E24] hover:text-white'}"
			>
				{#if tab.id === 'home'}
					<Home class="h-5 w-5" />
				{:else if tab.id === 'signals'}
					<Radio class="h-5 w-5" />
				{:else}
					<Heart class="h-5 w-5" />
				{/if}
				<span class="text-[9px] font-bold tracking-wider">{tab.label}</span>
			</button>
		{/each}
		<button
			type="button"
			onclick={() => radioStore.toggleHopMode()}
			class="flex w-full cursor-pointer flex-col items-center justify-center gap-1.5 rounded-2xl py-3 transition-colors {radioStore
				.settings.hopMode
				? 'bg-[#0a1c11] text-[#00FF7F]'
				: 'text-[#888888] hover:bg-[#1E1E24] hover:text-white'}"
			aria-label="Toggle Hop Mode"
			title="Toggle Hop Mode (Constellation Arcs)"
		>
			<Orbit class="h-5 w-5" />
			<span class="text-[9px] font-bold tracking-wider">HOP</span>
		</button>
	</nav>

	<div class="mt-auto flex w-full flex-col gap-1 px-2.5">
		<a
			href="https://github.com/Prathewsh/RadioHorizon/releases"
			target="_blank"
			rel="noopener noreferrer"
			class="flex w-full cursor-pointer flex-col items-center justify-center gap-1.5 rounded-2xl py-3 text-[#888888] transition-colors hover:bg-[#1E1E24] hover:text-[#00FF7F]"
			aria-label="Download App"
		>
			<Download class="h-5 w-5" />
			<span class="text-[9px] font-bold tracking-wider">APP</span>
		</a>
		<a
			href="https://github.com/Prathewsh/RadioHorizonWeb"
			target="_blank"
			rel="noopener noreferrer"
			class="group flex w-full flex-col items-center justify-center gap-1.5 rounded-2xl py-3 text-[#888888] transition-colors hover:bg-[#1E1E24] hover:text-white"
			aria-label="Radio Horizon on GitHub (opens in a new tab)"
		>
			<Star
				class="h-5 w-5 transition-colors group-hover:fill-[#eac54f] group-hover:text-[#eac54f] group-focus-visible:fill-[#eac54f] group-focus-visible:text-[#eac54f]"
			/>
			<span class="text-[9px] font-bold tracking-wider">GITHUB</span>
		</a>
		<button
			type="button"
			onclick={() => (radioStore.activeTab = 'settings')}
			class="flex w-full cursor-pointer flex-col items-center justify-center gap-1.5 rounded-2xl py-3 text-[#888888] transition-colors hover:bg-[#1E1E24] hover:text-white"
			aria-label="Preferences"
		>
			<Settings class="h-5 w-5" />
			<span class="text-[9px] font-bold tracking-wider">SETTINGS</span>
		</button>
	</div>
</aside>
