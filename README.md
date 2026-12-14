# Radio Horizon Web

Radio Horizon Web is an internet radio player with a full-screen 3D globe, a searchable worldwide station directory, and live playback.

![Radio Horizon](horizon.png)

## Features

- **Home (Horizon Explorer).** Explore a 3D globe that rotates when idle and pauses when hovered. Drag to rotate, scroll or pinch to zoom, and select any surface dot to tune in—the active station pulses with a live green ring. Signal Analyzer shows the mapped station count, playback status, and the active station's local time and weather.
- **Hop Mode (Constellation Arcs).** Toggle Hop Mode from the sidebar or Preferences to draw animated arcs on the globe connecting the active station to stations in other countries sharing a genre or language—click any arc to hop along the thread.
- **Nearby Signals.** The globe starts over your first preferred country. Nearby Signals suggests up to two stations based on that country and your preferred languages. It searches the station directory when the mapped stations provide too few matches.
- **Live Spectrum.** The desktop visualizer uses Web Audio to display frequency bars driven by the playing stream. The bars clear when playback pauses, buffers, or ends.
- **Signals (Broadcasters).** Browse the worldwide Radio Browser directory, including stations without map coordinates. Search the full catalog by station name or tag, filter by country or saved preferences, and use **Load More Signals** to fetch additional results. India is always available as a country filter. Entries with blank names are hidden.
- **Library and mini-player.** Save stations to your Wishlist, revisit recently played stations, and use the mini-player to pause, resume, stop, or save the current station.
- **Settings and navigation.** Save preferred countries and languages, clear your Wishlist or listening history, or reset all local app data. The desktop sidebar includes a GitHub star link above Settings, and mobile navigation uses a floating bottom bar.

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
