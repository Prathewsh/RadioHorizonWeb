<script lang="ts">
	import { resolve } from '$app/paths';
	import { ArrowLeft } from 'lucide-svelte';
</script>

<svelte:head>
	<title>Policies · Radio Horizon</title>
</svelte:head>

<div
	class="mx-auto flex min-h-screen w-full max-w-3xl flex-col gap-8 px-6 py-8 text-white"
	style="max-width: 48rem; margin: 0 auto; padding: 2rem 1.5rem;"
>
	<header class="flex items-center gap-4">
		<a
			href={resolve('/')}
			class="flex h-10 w-10 items-center justify-center rounded-xl bg-[#1E1E24] text-white transition-colors hover:bg-[#2A2A32]"
			aria-label="Back to Home"
		>
			<ArrowLeft class="h-5 w-5" />
		</a>
		<div>
			<p class="text-[11px] font-bold tracking-[0.18em] text-[#00FF7F] uppercase">RADIO HORIZON</p>
			<h1 class="text-xl font-bold text-white">Privacy Policy &amp; Terms</h1>
		</div>
	</header>

	<div
		class="space-y-6 rounded-2xl border border-white/10 bg-[#141419] p-6 text-sm leading-relaxed text-[#CCCCCC]"
		style="padding: 1.5rem;"
	>
		<section class="space-y-2">
			<h2 class="text-base font-semibold text-white">1. Overview</h2>
			<p>
				Radio Horizon is a web-based radio explorer that lets you discover and listen to publicly
				available internet radio streams on an interactive 3D globe.
			</p>
		</section>

		<section class="space-y-2">
			<h2 class="text-base font-semibold text-white">2. Data We Store</h2>
			<p>
				Radio Horizon does not operate a user database or collect personal data on external servers.
				Your preferences, saved stations, and settings are stored locally in your browser via
				<code class="rounded bg-white/10 px-1.5 py-0.5 text-xs text-white">localStorage</code>.
			</p>
		</section>

		<section class="space-y-2">
			<h2 class="text-base font-semibold text-white">3. Spotify Integration</h2>
			<p>
				If you choose to enable Spotify features and connect your Spotify account, authentication
				uses Spotify's Authorization Code with PKCE flow directly between your browser and Spotify.
			</p>
			<ul class="list-disc space-y-1 pl-5 text-[#AAAAAA]">
				<li>Your Spotify access token is stored only in your browser's local storage.</li>
				<li>
					Station metadata is sent to Spotify's Web API solely to display matching track artwork,
					title, artist, and a link to open the track on Spotify.
				</li>
				<li>We do not sell, share, or store your Spotify account data on any server.</li>
				<li>
					You can disconnect your Spotify account at any time in <strong>
						Settings → Spotify
					</strong>.
				</li>
			</ul>
		</section>

		<section class="space-y-2">
			<h2 class="text-base font-semibold text-white">4. Third-Party Services</h2>
			<p>
				Radio streams and station directories are provided by third-party broadcasters and public
				radio APIs. Playback connects directly to those stream URLs.
			</p>
		</section>

		<section class="space-y-2">
			<h2 class="text-base font-semibold text-white">5. Terms of Use</h2>
			<p>
				Radio Horizon is provided as-is for personal, non-commercial listening. All trademarks,
				station names, and album artwork belong to their respective owners.
			</p>
		</section>

		<p class="border-t border-white/10 pt-4 text-xs text-[#666666]">
			Last updated: December 16, 2026
		</p>
	</div>
</div>
