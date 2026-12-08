# Radio Horizon Web

A web-based internet radio player built with SvelteKit, Tailwind CSS, and `globe.gl`, featuring global station discovery on an interactive 3D globe, live audio playback, wishlist, listening history, and customizable signal preferences.

## Features

- **Home (Horizon Explorer):** Interactive 3D Earth globe with mapped radio signal nodes, click-to-play tuning, and a live Signal Analyzer status card.
- **Signals (Broadcasters):** Search and filter worldwide radio stations by country and preferred languages/countries.
- **Library:** Save favorite stations to your Wishlist and revisit recently played stations from local listening history.
- **Mini-Player:** Persistent playback bar with live/buffering status, play/pause, wishlist toggle, and stop controls.
- **Preferences:** Customize globe node density (`Performance`, `Balanced`, `High Fidelity`), preferred languages, preferred countries, and clear local data.

## Tech Stack

- **Framework:** SvelteKit 3 (Svelte 5 runes)
- **Styling:** Tailwind CSS v4, Figtree typography
- **3D Globe:** `globe.gl`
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
