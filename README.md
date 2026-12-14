# ECHO: THE LAST SIGNAL

*ECHO: THE LAST SIGNAL — a dark-fantasy platformer about the last light in a world that lost all sound (related search: “ECHO last light”). By Jalitha Supeshala.*

A 2D dark-fantasy action platformer.

After **The Great Quiet** stole all sound from the world, hero **Nero** sets out to find his missing sister **Lira**. **Nyra**, the winged Echo Guardian, grants him the powers of **Shadow Dash** and **Resonance Bind** for the journey.

## About this repository

This repository contains the **browser version source code** of the game, built with a custom JavaScript Canvas engine — no game framework.

> ⚠️ **Assets note:** The full game also uses 227 image/audio asset files (~110 MB of PNG sprites/backgrounds and MP3 sounds). Those binary assets are **not included in this repository yet**, so the game will not run completely from this code alone. They will be added separately (release download) later.

The game is now being rebuilt in **Godot (GDScript)** for Android / Google Play, using this browser version as the design reference.

## Features (browser version)

- Custom 2D engine: physics, camera, parallax rendering, particles, dynamic lighting
- Story cutscenes with dialogue (Sinhala / English), letterbox presentation
- Combat: 3-hit sword combo, Shadow Dash, Resonance Bind
- Enemies with patrol / alert / chase AI, a Shadow Captain mini-boss
- **Stone Warden** boss fight with stun crystals
- Save statues, coins, memories, puzzles (seal crystals, rune gate, levers)
- Touch controls for mobile + keyboard controls
- Graphics presets and pause menu

## Controls (browser version)

| Action | Keys |
|---|---|
| Move | Arrow keys / A, D |
| Jump / double jump | Space / W / ↑ |
| Attack | J / Z |
| Shadow Dash | Shift / K / X |
| Resonance Bind | C / Q / V |
| Interact | E / F |

Touch buttons are shown on mobile.

## How to run

Serve the folder locally (assets required for the full game, see note above):

```bash
npx serve .
```

## Project structure

```
index.html            # entry page
css/style.css         # styles / HUD
js/main.js            # game bootstrap
js/engine/            # game loop, physics, input, camera, audio, asset loader
js/entities/          # player, enemies, boss
js/levels/            # section / zone level data
js/systems/           # story, cinematics, parallax, lighting, particles, save
js/ui/                # HUD
assets/               # sprites, backgrounds, audio (not in this repo yet)
```

## Tech

JavaScript · HTML5 Canvas · CSS — and Godot / GDScript for the Android rebuild.

## Author

[Jalitha Supeshala](https://github.com/jalitha-supeshala)
