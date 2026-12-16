<script lang="ts">
	import {
		Play,
		Pause,
		X,
		Heart,
		Loader2,
		Share2,
		Check,
		Copy,
		Download,
		Volume2,
		VolumeX,
		SlidersHorizontal,
		Circle,
		Square
	} from 'lucide-svelte';
	import { radioStore } from '#lib/radio.svelte';
	import type { EqPreset } from '#lib/types';

	let showShareModal = $state(false);
	let showAudioControls = $state(false);
	let copied = $state(false);
	let copyTimeout: ReturnType<typeof setTimeout> | null = null;
	let qrCanvas: HTMLCanvasElement | undefined = $state();
	let qrReady = $state(false);
	let qrError = $state(false);

	const eqOptions: { id: EqPreset; label: string }[] = [
		{ id: 'flat', label: 'Flat' },
		{ id: 'bass_boost', label: 'Bass Boost' },
		{ id: 'voice', label: 'Voice' }
	];

	function getShareUrl(stationuuid: string): string {
		return `${window.location.origin}${window.location.pathname}?station=${encodeURIComponent(stationuuid)}`;
	}

	$effect(() => {
		const station = radioStore.currentStation;
		const canvas = qrCanvas;
		if (!showShareModal || !canvas || !station) return;
		let cancelled = false;
		qrReady = false;
		qrError = false;
		const url = getShareUrl(station.stationuuid);

		void (async () => {
			const { default: QRCode } = await import('qrcode');
			if (cancelled) return;
			const qrSize = 200;
			const offscreen = document.createElement('canvas');
			await QRCode.toCanvas(offscreen, url, {
				width: qrSize,
				margin: 1,
				color: {
					dark: '#FFFFFF',
					light: '#00000000'
				}
			});

			if (cancelled) return;
			const ctx = canvas.getContext('2d');
			if (!ctx) throw new Error('Canvas unavailable');

			const w = 260;
			const h = 330;
			const dpr = window.devicePixelRatio || 1;
			canvas.width = w * dpr;
			canvas.height = h * dpr;
			canvas.style.width = `${w}px`;
			canvas.style.height = `${h}px`;
			ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

			// Deep space gradient card background
			const bgGrad = ctx.createLinearGradient(0, 0, w, h);
			bgGrad.addColorStop(0, '#0B1026');
			bgGrad.addColorStop(0.5, '#13112B');
			bgGrad.addColorStop(1, '#081C24');
			ctx.fillStyle = bgGrad;
			ctx.beginPath();
			ctx.roundRect(0, 0, w, h, 20);
			ctx.fill();

			// Multi-color gradient border (emerald -> cyan -> violet)
			const borderGrad = ctx.createLinearGradient(0, 0, w, h);
			borderGrad.addColorStop(0, '#00FF7F');
			borderGrad.addColorStop(0.5, '#38BDF8');
			borderGrad.addColorStop(1, '#A855F7');
			ctx.strokeStyle = borderGrad;
			ctx.lineWidth = 2;
			ctx.beginPath();
			ctx.roundRect(1, 1, w - 2, h - 2, 19);
			ctx.stroke();

			// Header
			ctx.fillStyle = '#38BDF8';
			ctx.font = '700 10px Figtree, sans-serif';
			ctx.textAlign = 'center';
			ctx.fillText('RADIO HORIZON · LISTEN TOGETHER', w / 2, 28);

			// Station name
			ctx.fillStyle = '#FFFFFF';
			ctx.font = '700 14px Figtree, sans-serif';
			const title = station.name.length > 24 ? `${station.name.slice(0, 22)}…` : station.name;
			ctx.fillText(title, w / 2, 48);

			// QR frame
			const qrX = (w - qrSize) / 2;
			const qrY = 64;
			ctx.fillStyle = 'rgba(255, 255, 255, 0.06)';
			ctx.beginPath();
			ctx.roundRect(qrX - 8, qrY - 8, qrSize + 16, qrSize + 16, 14);
			ctx.fill();
			ctx.drawImage(offscreen, qrX, qrY, qrSize, qrSize);

			// Footer
			ctx.fillStyle = '#A78BFA';
			ctx.font = '600 10px Figtree, sans-serif';
			ctx.fillText('SCAN TO TUNE IN LIVE', w / 2, 304);
			qrReady = true;
		})().catch(() => {
			if (!cancelled) qrError = true;
		});

		return () => {
			cancelled = true;
		};
	});

	async function copyShareLink(stationuuid: string) {
		try {
			await navigator.clipboard.writeText(getShareUrl(stationuuid));
			copied = true;
			if (copyTimeout) clearTimeout(copyTimeout);
			copyTimeout = setTimeout(() => {
				copied = false;
			}, 2000);
		} catch {
			// Ignore clipboard errors
		}
	}

	function downloadQr(name: string) {
		if (!qrCanvas || !qrReady) return;
		const link = document.createElement('a');
		const slug =
			name
				.toLowerCase()
				.replace(/[^a-z0-9]+/g, '-')
				.replace(/^-|-$/g, '') || 'station';
		link.download = `horizon-${slug}-qr.png`;
		link.href = qrCanvas.toDataURL('image/png');
		link.click();
	}

	async function nativeShare(stationuuid: string, name: string) {
		const url = getShareUrl(stationuuid);
		if (navigator.share) {
			try {
				await navigator.share({
					title: `Listen to ${name} on Radio Horizon Explorer`,
					text: `Tune in to ${name} with me!`,
					url
				});
			} catch {
				// Ignore cancelled share
			}
		}
	}
</script>

{#if radioStore.currentStation}
	{@const station = radioStore.currentStation}
	{@const wishlisted = radioStore.isWishlisted(station.stationuuid)}
	{@const isNews = /\bnews\b/i.test(`${station.name} ${station.tags}`)}
	<div
		class="fixed bottom-24 left-1/2 z-40 flex w-[calc(100%-2rem)] max-w-md -translate-x-1/2 flex-col rounded-2xl border border-white/10 bg-[#141419]/95 px-4 py-3 shadow-2xl backdrop-blur-md"
	>
		<div class="flex items-center justify-between gap-3">
			<div class="flex min-w-0 flex-1 items-center gap-3">
				<div class="relative flex h-2.5 w-2.5 shrink-0 items-center justify-center">
					{#if radioStore.isPlaying}
						<span
							class="absolute inline-flex h-full w-full animate-ping rounded-full opacity-75 {isNews
								? 'bg-red-400'
								: 'bg-[#00FF7F]'}"
						></span>
					{/if}
					<span
						class="relative inline-flex h-2.5 w-2.5 rounded-full {radioStore.playbackError
							? 'bg-[#FF4B4B]'
							: radioStore.isPlaying
								? isNews
									? 'bg-red-500'
									: 'bg-[#00FF7F]'
								: 'bg-[#888888]'}"
					></span>
				</div>

				<button
					type="button"
					onclick={() => (showShareModal = true)}
					class="min-w-0 flex-1 cursor-pointer text-left"
					title="Click to share currently playing station"
				>
					<p class="truncate text-sm font-semibold text-white">{station.name}</p>
					<p class="truncate text-xs text-[#888888]">
						{#if radioStore.playbackError}
							<span class="text-[#FF4B4B]">{radioStore.playbackError}</span>
						{:else if radioStore.recordingError}
							<span class="text-[#FF4B4B]">{radioStore.recordingError}</span>
						{:else if radioStore.isSavingRecording}
							Saving MP3…
						{:else if radioStore.isBuffering}
							Connecting signal...
						{:else if radioStore.isPlaying}
							Live · {station.country || 'Global'}
						{:else}
							Paused · {station.country || 'Global'}
						{/if}
					</p>
				</button>
			</div>

			<div class="flex items-center gap-1.5">
				<button
					type="button"
					onclick={() =>
						radioStore.isRecording ? radioStore.stopRecording() : radioStore.startRecording()}
					disabled={!radioStore.isRecording &&
						(!radioStore.isPlaying || radioStore.isSavingRecording)}
					class="flex h-9 cursor-pointer items-center justify-center gap-1.5 rounded-full px-2 transition-colors hover:bg-[#1E1E24] disabled:cursor-not-allowed disabled:opacity-50 {radioStore.isRecording
						? 'text-red-500'
						: 'text-[#888888] hover:text-white'}"
					aria-label={radioStore.isRecording ? 'Stop recording and save MP3' : 'Record MP3 clip'}
					title={radioStore.isRecording ? 'Stop & save MP3' : 'Record MP3 clip'}
				>
					{#if radioStore.isRecording}
						<Square class="h-3.5 w-3.5 fill-current" />
						<span class="text-[11px] font-bold tabular-nums">{radioStore.recordingSeconds}s</span>
					{:else}
						<Circle class="h-3.5 w-3.5" />
					{/if}
				</button>

				<button
					type="button"
					onclick={() => (showAudioControls = !showAudioControls)}
					class="flex h-9 w-9 cursor-pointer items-center justify-center rounded-full transition-colors hover:bg-[#1E1E24] {showAudioControls
						? 'text-[#00FF7F]'
						: 'text-[#888888] hover:text-white'}"
					aria-label="Volume and Equalizer"
					title="Volume & Equalizer"
				>
					<SlidersHorizontal class="h-4 w-4" />
				</button>

				<button
					type="button"
					onclick={() => (showShareModal = true)}
					class="flex h-9 w-9 cursor-pointer items-center justify-center rounded-full text-[#888888] transition-colors hover:bg-[#1E1E24] hover:text-white"
					aria-label="Share station link and QR"
					title="Listen together (share link & QR)"
				>
					<Share2 class="h-4 w-4" />
				</button>

				<button
					type="button"
					onclick={() => radioStore.toggleWishlist(station)}
					class="flex h-9 w-9 cursor-pointer items-center justify-center rounded-full text-[#888888] transition-colors hover:bg-[#1E1E24] hover:text-white"
					aria-label="Toggle wishlist"
				>
					<Heart class="h-4 w-4 {wishlisted ? 'fill-[#00FF7F] text-[#00FF7F]' : ''}" />
				</button>

				<button
					type="button"
					onclick={() => radioStore.togglePlay()}
					class="flex h-9 w-9 cursor-pointer items-center justify-center rounded-full bg-[#00FF7F] text-[#0F0F13] transition-transform active:scale-95"
					aria-label={radioStore.isPlaying ? 'Pause' : 'Play'}
				>
					{#if radioStore.isBuffering}
						<Loader2 class="h-4 w-4 animate-spin" />
					{:else if radioStore.isPlaying}
						<Pause class="h-4 w-4 fill-current" />
					{:else}
						<Play class="ml-0.5 h-4 w-4 fill-current" />
					{/if}
				</button>

				<button
					type="button"
					onclick={() => radioStore.stopPlayback()}
					class="flex h-9 w-9 cursor-pointer items-center justify-center rounded-full text-[#888888] transition-colors hover:bg-[#1E1E24] hover:text-white"
					aria-label="Stop playback"
				>
					<X class="h-4 w-4" />
				</button>
			</div>
		</div>

		<div
			class="grid transition-[grid-template-rows,opacity] duration-300 ease-out {showAudioControls
				? 'grid-rows-[1fr] opacity-100'
				: 'grid-rows-[0fr] opacity-0'}"
		>
			<div class="overflow-hidden">
				<div class="mt-2.5 flex flex-col gap-2.5 border-t border-white/[0.06] pt-2.5">
					<div class="flex items-center gap-2.5">
						<button
							type="button"
							onclick={() => radioStore.toggleMute()}
							class="flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-full text-[#888888] hover:text-white"
							aria-label={radioStore.muted ? 'Unmute' : 'Mute'}
						>
							{#if radioStore.muted || radioStore.volume === 0}
								<VolumeX class="h-4 w-4 text-[#FF4B4B]" />
							{:else}
								<Volume2 class="h-4 w-4 text-[#00FF7F]" />
							{/if}
						</button>
						<input
							type="range"
							min="0"
							max="1"
							step="0.01"
							value={radioStore.muted ? 0 : radioStore.volume}
							oninput={(e) => radioStore.setVolume(Number((e.target as HTMLInputElement).value))}
							class="h-1.5 flex-1 cursor-pointer accent-[#00FF7F]"
							aria-label="Volume"
						/>
						<span class="w-9 text-right text-[11px] font-semibold text-[#888888]">
							{Math.round((radioStore.muted ? 0 : radioStore.volume) * 100)}%
						</span>
					</div>
					<div class="flex items-center justify-between gap-2">
						<span class="text-[10px] font-bold tracking-[0.14em] text-[#888888] uppercase">EQ</span>
						<div class="flex gap-1.5">
							{#each eqOptions as opt (opt.id)}
								<button
									type="button"
									onclick={() => radioStore.setEqPreset(opt.id)}
									class="cursor-pointer rounded-full px-2.5 py-1 text-[11px] font-semibold transition-colors {radioStore.eqPreset ===
									opt.id
										? 'bg-[#00FF7F] text-[#0F0F13]'
										: 'bg-[#1E1E24] text-[#888888] hover:text-white'}"
								>
									{opt.label}
								</button>
							{/each}
						</div>
					</div>
				</div>
			</div>
		</div>
	</div>

	{#if showShareModal}
		<div
			class="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
			role="dialog"
			aria-modal="true"
			aria-label="Listen Together"
		>
			<div class="w-full max-w-xs rounded-2xl border border-white/10 bg-[#141419] p-5 shadow-2xl">
				<div class="flex items-start justify-between gap-3">
					<div class="min-w-0">
						<p class="text-[10px] font-bold tracking-[0.16em] text-[#00FF7F] uppercase">
							LISTEN TOGETHER
						</p>
						<p class="mt-0.5 truncate text-base font-bold text-white">{station.name}</p>
						<p class="truncate text-xs text-[#888888]">{station.country || 'Global'}</p>
					</div>
					<button
						type="button"
						onclick={() => (showShareModal = false)}
						class="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-full text-[#888888] transition-colors hover:bg-[#1E1E24] hover:text-white"
						aria-label="Close share modal"
					>
						<X class="h-4 w-4" />
					</button>
				</div>

				<div class="mt-4 flex justify-center">
					<canvas bind:this={qrCanvas} class="rounded-2xl shadow-lg" hidden={!qrReady}></canvas>
					{#if qrError}
						<p class="text-sm text-[#aaa]" role="status">
							Could not generate the QR code. You can still copy the link.
						</p>
					{:else if !qrReady}
						<p class="text-sm text-[#aaa]" role="status">Generating QR code…</p>
					{/if}
				</div>

				<div class="mt-4 grid grid-cols-2 gap-2">
					<button
						type="button"
						onclick={() => copyShareLink(station.stationuuid)}
						class="flex cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-[#1E1E24] px-3 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-[#2A2A32]"
					>
						{#if copied}
							<Check class="h-3.5 w-3.5 text-[#00FF7F]" />
							<span class="text-[#00FF7F]">Copied</span>
						{:else}
							<Copy class="h-3.5 w-3.5" />
							<span>Copy Link</span>
						{/if}
					</button>

					<button
						type="button"
						disabled={!qrReady}
						onclick={() => downloadQr(station.name)}
						class="flex cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-[#1E1E24] px-3 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-[#2A2A32]"
					>
						<Download class="h-3.5 w-3.5" />
						<span>Download QR</span>
					</button>
				</div>

				{#if typeof navigator !== 'undefined' && 'share' in navigator}
					<button
						type="button"
						onclick={() => nativeShare(station.stationuuid, station.name)}
						class="mt-2 flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-[#00FF7F] px-3 py-2.5 text-xs font-bold text-[#0F0F13] transition-opacity hover:opacity-90"
					>
						<Share2 class="h-3.5 w-3.5" />
						<span>Share</span>
					</button>
				{/if}
			</div>
		</div>
	{/if}
{/if}
