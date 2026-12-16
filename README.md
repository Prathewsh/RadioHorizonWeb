<p align="center">
  <img src="src/lib/assets/logo.png" alt="Radio Horizon Logo" width="84" />
</p>

<h1 align="center">Radio Horizon Web</h1>

<p align="center">
  An interactive internet radio experience that lets you explore the world through live radio broadcasts — no ads, ever.
</p>

<table>
  <tr>
    <td valign="middle"><img src="horizon.png" alt="Radio Horizon" /></td>
    <td valign="middle" width="26%"><img src="mobile.png" alt="Radio Horizon Mobile" /></td>
  </tr>
</table>

## Features

- **Home (Horizon Explorer).** Explore a 3D globe set against a deep space background with animated shooting stars. Drag to rotate, scroll or pinch to zoom, and select any surface dot to tune in—the active station pulses with a live green ring. Signal Analyzer shows the mapped station count, playback status, and the active station's local time and weather, with a compact layout on mobile.
- **Hop Mode (Constellation Arcs).** Toggle Hop Mode from the sidebar or Preferences to draw animated arcs on the globe connecting the active station to stations in other countries sharing a genre or language—click any arc to hop along the thread.
- **Nearby Signals.** On desktop, Nearby Signals suggests up to two stations based on your first preferred country and preferred languages, searching the station directory when mapped stations provide too few matches.
- **Live Visualizer.** The desktop visualizer uses Web Audio to display frequency bars driven by the playing stream. The bars clear when radio playback pauses, buffers, or ends. When Spotify is playing and radio audio is idle, the same panel shows animated Spotify playback activity.
- **Listen Together.** Share any playing station via a direct `?station=<uuid>` link or a designed cosmic QR code card. Recipients opening the link or scanning the QR code automatically tune into the same station, with options to copy the link, download the QR card as PNG, or use native share.
- **Signals (Broadcasters).** Browse the worldwide Radio Browser directory, including stations without map coordinates. Launch **Curated Moods / Vibes** (`Lo-Fi`, `Jazz`, `News` with a live pulsing indicator, `Classical`, `Ambient`, `Rock`, `Electronic`), search by station name or tag, filter by country dropdown or saved preferences, and use **Load More Signals** to fetch additional results.
- **Library, Custom Stations & Listening Profile.** Save stations to your Wishlist, revisit recently played stations, add your own **Custom Stations** by stream URL, and view your local **Listening Profile** (total listening time, top countries, and top genres).
- **Mini-Player & Audio Controls.** Pause, resume, stop, wishlist, or share the current station, with a smooth expandable **Volume & Equalizer** panel (`Flat`, `Bass Boost`, `Voice` via Web Audio) and a red pulsing indicator for live news stations.
- **MP3 Recording.** Record the current live stream from the mini-player. The timer shows how long you’ve been recording, and stopping the recording downloads the clip as an MP3. Pausing playback, stopping the stream, or switching stations also ends the recording and saves the clip.
- **Settings and navigation.** Configure Globe Visuals, toggle Constellation Arcs and optional Atmosphere Glow with iOS-style switches, save preferred countries and languages, clear your Wishlist or listening history, or reset all local app data. The desktop sidebar includes a GitHub star link above Settings, and mobile navigation uses a floating bottom bar.

### Optional Spotify features

Turn on **Enable Spotify Features** in Preferences and sign in with Spotify. Live radio is available without a Spotify account.

- **Spotify Library.** Open **Library → Spotify** to browse your playlists, view their tracks, and search for songs.
- **Browser playback.** Spotify Premium listeners can play full songs in the browser. When full playback is unavailable, you can play a preview in Radio Horizon if Spotify provides one.
- **Now Playing.** While a Spotify song plays in the browser, the desktop Home card shows its artwork, track details, and progress.

### Globe modes

| Mode          | Stations displayed                             |
| ------------- | ---------------------------------------------- |
| Performance   | Up to 600 mapped stations                      |
| Balanced      | Up to 1,200 mapped stations                    |
| High Fidelity | Every named station with valid map coordinates |

Switching to High Fidelity in Settings prompts for confirmation because loading and rendering the full set can take longer and slow down the globe. Horizon Explorer shows a status label while High Fidelity is enabled.

## Tech Stack

- **Framework:** SvelteKit 3 (Svelte 5 runes)
- **Styling:** Tailwind CSS v4, Figtree typography
- **3D Globe:** `globe.gl`
- **Audio visualization:** Web Audio API and Canvas
- **Icons:** `lucide-svelte`
- **Data:** Radio Browser API (`radio-browser.info`)
- **Persistence:** `localStorage`

## Getting Started

```zsh
bun install
bun run dev
```

### Production Build

```zsh
bun run build
bun run preview
```
