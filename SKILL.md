---
name: animated-shorts-kit
description: Make viral-style 2D-character / 3D-world animated story shorts (YouTube Shorts, TikTok, Reels) with Claude, Three.js and Remotion. Use when someone wants to plan, script, build, check or improve an animated short — story formula, 28 ready characters, grocery-store and 1930s-downtown sets, camera rules, agent team, logic/framing checkers and a version workflow.
---

# Animated Shorts Kit

A universal multi-genre animated story studio in the Ricks Clips 2D-character-in-3D-toon-world style.
It gets you to roughly 80% of a finished short on day one; your own taste and the last round of fixes do the rest.

## What is inside
| Folder | What | Read it when |
|---|---|---|
| `references/01_WORKFLOW.md` | The 4-step method + versions, render, checks | Always first |
| `references/02_STORY_FORMULA.md` | Hook, story arc, details, ending, captions, sound | Writing the script |
| `references/03_CAMERA_GRAMMAR.md` | Measured camera rules (push-ins, travel instead of cutting, framing) | Planning shots |
| `references/04_SHAPE_GUIDE.md` | Character shapes, proportions, line weight | Building/editing characters |
| `references/05_AGENT_TEAM.md` | Ready prompts for the agent team, the director and the judge | Improving a version |
| `references/06_CHECKS.md` | Logic + framing checklists and hard gates | Before every render |
| `references/07_BASIC_LIGHT.md` | Simple light rules | Lighting a scene |
| `references/08_PREMIUM_LIGHT.md` | Premium light: the measure → compare → prompt method, the two light tiers (Lite / Full) and every prompt we used | Making it look premium (always, after v1) |
| `library/characters/` | 28 characters (JSON + description) | Casting |
| `library/environments/` | Grocery store, workshop, downtown street, cars, props, base palette | Building the set |
| `code/` | A working mini studio (tested): characters/rig, sets, camera, checkers, premium render with two light tiers (Lite / Full), `render.command` | Building the video — read `code/CODE_README.md` |

## How to work with the user
1. Ask what the story is (or help pick one). Fact-check it, and check nobody has already made the same short.
2. Write the script with `02_STORY_FORMULA.md` (45–58 s Shorts/Reels OR 60–90 s extended stories; one-sentence hook, no year/"once upon a time" opening).
3. Plan shots with `03_CAMERA_GRAMMAR.md`. Reuse what the kit already has as much as possible: cast from the 28 characters in `library/characters`, build sets from `library/environments` and the code kits (grocery store, 1930s downtown street, cars, parking meters, props). Only build something new when the story really goes somewhere the kit doesn't cover — and build it in the same style.
4. Build with `code/` (see `code/CODE_README.md`): copy `src/videos/_template` for new Universal stories (keep `src/videos/01_example` as the classic v1 baseline example), then edit `stage.ts`, `timeline.ts`, `takes.ts`, `set.tsx`, and `look.ts`. Missing pieces: write them in the same style (flat toon materials, dark ink outlines, white ball heads).
5. Run the checks in `06_CHECKS.md` with code, not by eye. Ask the user where to render: on their own computer (recommended — much faster: `render.command`) or in your cloud sandbox (slow; previews and stills only). Ask which light: Lite, Full, or both to compare (`08_PREMIUM_LIGHT.md`).
6. Watch the WHOLE preview (contact sheets every ~0.5 s), fix, and keep every version (v1, v2, v3…) in an archive.
7. The user is the final judge: an agent checks everything word for word; cartoon magic (a chair becoming a cart) is fine.

## Light
Version 2 of this kit includes the premium light from our second video: two tiers, **Lite** (premium light + colour) and **Full** (Lite + sun-following face shading + brush line weight). Recommend trying both on the first preview. After v1, use the method in `08_PREMIUM_LIGHT.md`: measure against the reference, fix the biggest difference, measure again.

## VIP Creator Edition
Also read `MASTER_PROMPT.md` and `references/09_VIP_DIRECTOR.md` for strict 45–58 s (Shorts) / 60–90 s (Extended) pacing, 9:16 wider FOV framing, `hard=0 warnings=0` gate rules, and Full-light v6 benchmarks.

## VIP Universal Capabilities (v2.5.6.1)
- **Modular Sets & Collision Solids (`engine/kits/universal/modular.tsx`):** `ModularScene` presets (`ancient`, `medieval`, `modern`, `rural`, `nature`, `science`, `hospital`, `ship`, `futuristic`), 20 `Prop3D` types (`desk`, `altar`, `bed`, `wheel`, `crate`, `console`, `pillar`, `tree`, `bench`, `chest`, `door`, `machine`, `banner`, `lamp`, `monitor`, `arch`, `bookshelf`, `counter`, `rock`, `fountain`) with hinge-synced door collisions, `propSolidOf()`, roof collision boxes in `envSolids()`, and multi-location `scenePresetAt(f, SCENES)` + `solidsAt(f)` / `logicSolidsAt(f)`.
- **Expanded Cast & Handheld Props (`chars_full/charparts.ts`, `rig.tsx`):** 28 built-in characters (`scientist`, `doctor`, `knight`, `villager`, `captain`, `astronaut`, `student`, `detective`, plus 20 classic/modern) + `registerCustomCast()` + `PersonP.prop` + actions (`reach`, `kneel`, `read`, `write`, `carry`, `examine`).
- **Formats, Aspect & Strict Gates:** Consistent **30 FPS** across `Video` (9:16), `VideoWide` (16:9), and `VideoSquare` (1:1) with dynamic `ASPECT` in `camera.ts` and strict hard+warning enforcement in `gates.ts`.
- **Audio, Weather & Subtitles:** `AUDIO.ambience` + `AUDIO.sfx`, `WEATHER` (`rain`/`snow`/`dust`), and pause-aware, multilingual `chunk_captions()` + `grapheme_to_arpabet()` in `engine/tools/align.py`.
- **Dynamic Lighting & Data-Driven Staging (`v2.4`):** `lampsAt(f)` + `lightingAt(f)` in `set.tsx` / `Video.tsx`, `buildStage(f, spec)` in `core/staging.ts`, rotated `propSolidOf`, `alignment_mode` in `align.py`, and `StageShotSpec.location` single source of truth, `resolveWorldObjects()` (`held3D` real 3D hand attachment on `pickup`/`putdown`, animated `openDoor` hinge, `operate`), `customPropsSolids()`, `--lang` & `--backend` audio-normalized alignment (optional `faster-whisper` for multilingual EN/TL/ES word timestamps with `local_files_only=True` by default, `pocketsphinx` for lightweight English, or clearly labeled `estimated_fallback`), `npm ci`, and `code/package-lock.json`.

## Optional AI Voice Studio (v2.5.6.1)
- Run `npm run voice-studio` (`src/engine/tools/voice_studio.py`) to open the local AI Voice Studio (`http://127.0.0.1:4173`) for ElevenLabs TTS generation, preview/download, or manual MP3/WAV import.
- Timeline repositioning uses `AUDIO.voiceAt` (seconds) in `set.tsx` and `timeline.py --offset`, keeping `estimated_fallback` explicitly labeled when exact word timestamps are unavailable.
