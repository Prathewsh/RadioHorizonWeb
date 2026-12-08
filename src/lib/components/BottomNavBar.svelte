<script lang="ts">
	import { Home, Radio, Heart } from 'lucide-svelte';
	import { radioStore } from '#lib/radio.svelte';
	import type { ActiveTab } from '#lib/types';

	const tabs: { id: ActiveTab; label: string }[] = [
		{ id: 'home', label: 'HOME' },
		{ id: 'signals', label: 'SIGNALS' },
		{ id: 'library', label: 'LIBRARY' }
	];
</script>

<nav
	class="fixed bottom-5 left-1/2 z-40 flex w-[calc(100%-2rem)] max-w-md -translate-x-1/2 items-center justify-around rounded-full border border-white/10 bg-[#1E1E24]/95 px-4 py-2.5 shadow-2xl backdrop-blur-md"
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
