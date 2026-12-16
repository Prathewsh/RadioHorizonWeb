<script lang="ts">
	import './layout.css';
	import favicon from '#lib/assets/favicon.png';
	import { spotifyStore } from '#lib/spotify.svelte';
	import type { LayoutProps } from './$types';

	let { children, data }: LayoutProps = $props();

	$effect(() => {
		if (data.spotifyClientId) {
			spotifyStore.setClientId(data.spotifyClientId);
		}
	});
</script>

<svelte:head>
	<link rel="icon" href={favicon} />
</svelte:head>

{@render children()}
