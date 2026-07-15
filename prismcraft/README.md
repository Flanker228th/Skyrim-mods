# Prismcraft: Isles of Flux

A tiny browser voxel sandbox in the spirit of Minecraft, built from scratch
with [Three.js](https://threejs.org/) — original mechanics, and every
texture generated procedurally on a `<canvas>` at runtime (no ripped or
copied assets).

## The twist

The world is a scatter of small **floating islands** instead of one
infinite ground plane. Each island is made of **elemental crystal blocks**
(Ember, Frost, Verdant, Volt, Aether) instead of dirt/stone/wood. Placing
two *different* crystal types next to each other triggers a **Flux
Reaction** — a burst of particles plus a temporary effect in the world:

| Pairing | Effect |
| --- | --- |
| Ember + Frost | **Steamvent** — a rising thermal that lets you jump much higher near it for ~12s |
| Verdant + Volt | **Bloomsurge** — temporary vine bridges sprout on nearby Verdant blocks for ~15s |
| Frost + Volt | **Rime Circuit** — nearby ground turns slippery/icy for ~12s |
| Aether + anything | **Phase Rift** — you can walk straight through solid blocks near the reaction for ~6s |

There's no fall damage and no "death": drop below the islands and an
Aether updraft gently returns you to the spawn isle. A **Flux Cycle**
(instead of a day/night cycle) rotates the sky and lighting through four
moods — Verdant Noon, Ember Dusk, Aether Night, Frost Dawn — every 2.5
minutes.

A small herd of cattle wanders the islands, grazing and turning back
before they wander off an edge - just ambient NPCs, no breeding.

## Controls

- **Click** the canvas to lock the pointer and look around
- **WASD** move, **Space** jump, **Shift** sprint
- **Left click** break a block, **Right click** place the selected crystal
- **1-7** or mouse **scroll** to pick a crystal from the hotbar

## Running it

**Easiest: just double-click `Prismcraft.html`.** It's a single self-contained
file (Three.js and all game code inlined) — no server, no install, no
internet connection needed. Opens straight in your default browser. Save
it to your desktop (or make a shortcut to it) and it's a one-click launcher.

Alternatively, the `src/` version is a build-free ES module app for editing/
development, which needs a static file server (browsers block ES module
imports over `file://`):

```bash
npx serve .
# or
python3 -m http.server 8080
```

Then open the printed local URL in a modern desktop browser (Chrome,
Firefox, Edge). WebGL and pointer lock are required, so this won't run
well embedded in some sandboxed iframes — open it as a normal browser tab.

Three.js is vendored at `vendor/three.module.js` and `vendor/three.min.js`
(MIT licensed, unmodified builds) so the game runs fully offline with no
CDN dependency. If you edit anything under `src/`, regenerate
`Prismcraft.html` with:

```bash
node build-standalone.js
```

## Code layout

- `src/noise.js` — small seeded value-noise/fBm used for island shapes and heightmaps
- `src/textures.js` — procedurally paints a faceted "cut crystal" texture atlas on a canvas
- `src/blocks.js` — block/element registry
- `src/world.js` — island generation, voxel storage, face-culled mesh building, DDA raycast picking
- `src/player.js` — first-person controller with AABB voxel collision
- `src/reactions.js` — the Flux Reaction system (the game's core twist)
- `src/audio.js` — tiny WebAudio-synthesized sound effects (no audio files)
- `src/mobs.js` — wandering cattle (simple state-machine AI, no external model)
- `src/main.js` — scene setup, input, Flux Cycle sky, hotbar UI, game loop
