# Reference code — a working mini studio (Three.js + @react-three/fiber + Remotion, TypeScript)
Tested: installs, type-checks, passes the checkers and renders the example video.

## Run it
1. Install Node.js (LTS) from nodejs.org.
2. Mac: double-click `render.command` (installs once, runs the checks, asks LIGHT: Lite / Full / Both, renders to `out/`).
   Any OS: `npm ci` (reproducible from `package-lock.json`) → `npm run gates` → `npm run still` (one frame, Lite) / `npm run still:full` → `npm run preview` / `npm run preview:full`, and `npm test` (automated v2.5.6.1 test suite).
   Windows: set the light with `set REMOTION_LOOK=full` before the npx command.
3. Edit live: `npm run studio`.
Rendering happens on your own computer (fast). Don't render on a cloud machine.

## Make your own video
Copy `src/videos/_template` to `src/videos/02_my_story` for new Universal stories (`src/videos/01_example` is the preserved classic v1 baseline example), then edit:
timeline.ts (words + shots; generated from your voice with `src/engine/tools/timeline.py`), stage.ts (who stands where),
takes.ts (camera), set.tsx (which sets/props), look.ts (story mood). Then run render.command and pick it.

| path | what |
|---|---|
| src/engine/chars/charparts.ts | 28 characters (LOOKS, SHAPES), body parts, faces, 16 expressions |
| src/engine/chars/rig.tsx | character rig: poses, walk, grips (cart handle), carrying, gaze, mouth |
| src/engine/kits/grocery/store.tsx | grocery interior + shop front + shopping cart + extras |
| src/engine/kits/downtown/* | 1930s street block (28 shops), cars, parking meters, street clock |
| src/engine/look/draw.ts | procedural textures (brick, tiles, wallpaper, signs, labels, coins, clock…) |
| src/engine/look/look.ts, premium.ts, ink.ts | Premium light + colour (Lite): sun shadows over the whole frame, grade, sunsets, AO (off on faces), outlines |
| src/engine/chars_full/* | Full light: sun-following ball face shading, brush line weight, wedge brows, black glasses (swapped in when REMOTION_LOOK=full) |
| src/engine/render/Video.tsx | Render: lights, post chain (AO > bloom > ink > lens > tone > colour > grade > grain), captions |
| src/engine/core/* | clock (shots/words → frames), staging (paths, cars, seats, auto-gaze) |
| src/engine/camera/* | framing solver + continuous camera "takes" |
| src/engine/check/* | logic checker, framing checker, hard gates |
| src/engine/tools/* | timeline.py (voice words → timeline), sheet.py (contact sheets), align.py, sbs.py |

Light tiers: see `../references/08_PREMIUM_LIGHT.md`.

## VIP Universal Notes (30 FPS · Multi-Format · Cloud Render)
- **Compositions (`src/Root.tsx`, 30 FPS):** `Video` (1080×1920), `Preview` (540×960), `VideoWide` (1920×1080), `VideoSquare` (1080×1080). Set `REMOTION_COMP` when rendering/checking non-9:16 formats so `camera.ts` and `gates.ts` use the matching `ASPECT`.
- **Strict Gates:** `gates.ts` enforces both `hard=0` and `warnings=0` (use `STRICT_GATES=0` only for early v1 drafts).
- **Cloud Render:** `.github/workflows/render.yml` auto-detects the newest story folder (skipping `01_example` and `_template`) and supports `Video`, `VideoWide`, and `VideoSquare` in 2 parallel jobs.
- **Multi-Location Scenes (`solidsAt(f)` / `logicSolidsAt(f)`):** Set `location` in `STORY_STAGE` (`stage.ts`) as the single source of truth so `set.tsx`, `solids.ts`, `lampsAt`, and `lightingAt` stay synced per scene to switch environments mid-video while keeping collision and framing checks synchronized per frame.
- **Optional Multilingual Alignment (`align.py`):** Install `pip install -r src/engine/tools/requirements-align.txt` for `faster-whisper` (`--lang tl|es|en --backend faster-whisper --model small --device cpu`, pass `--allow-download` once to fetch models; otherwise falls back to `pocketsphinx` or `estimated_fallback`).

## AI Voice Studio (Optional ElevenLabs + Manual Fallback, v2.5.6.1)
Launch the local Voice Studio UI & backend (zero extra dependencies):
```bash
npm run voice-studio
# or: python3 src/engine/tools/voice_studio.py --port 4173
```
- **API Key Setup:** Enter and save your ElevenLabs API key in the studio UI (stored locally in `~/.config/ricks-clips/elevenlabs.json`, mode `0600`) or set `ELEVENLABS_API_KEY`. Keys are never exposed in frontend code, logs, or exported ZIPs.
- **Voice Controls:** Supports ElevenLabs `stability`, `similarity_boost`, `speed`, and supported `model_id` selection, plus audio preview, download (MP3/WAV), and direct timeline attachment (`AUDIO.voice` + `AUDIO.voiceAt` offset).
- **Manual Fallback:** You can import any local `.mp3` or `.wav` narration directly in the studio or via `align.py` + `timeline.py` without an ElevenLabs key.

### Timestamp Integration & Security (v2.5.6.1)
- **ElevenLabs `/with-timestamps`:** `voice_studio.py` calls `POST /v1/text-to-speech/{voice_id}/with-timestamps` first, converts character alignment into word-level timing (`elevenlabs_character_alignment` / `derived_word_timestamps`), and automatically falls back to ordinary TTS (`estimated_fallback`) if the timestamp endpoint fails.
- **Scene Marker Stripping:** Bracketed scene/shot markers (`[intro]`, `[scene 1]`, `[camera zoom]`) are stripped from TTS requests while remaining intact in the script for `timeline.py` scene mapping.
- **Local Studio Security:** `voice_studio.py` binds strictly to `127.0.0.1:4173`, validates `Host`/`Origin` headers and `X-Studio-Token` on mutating endpoints, and validates story IDs and audio filenames against path traversal.

### Audio Reliability, Rollback & Alignment Modes (v2.5.6.1)
- **FFmpeg-Free WAV Behavior:** When `ffmpeg` is unavailable, `align.py` converts uncompressed PCM WAVs (8/16/24/32-bit, mono or stereo) to verified `16 kHz mono 16-bit PCM` using Python stdlib before returning `normalized=True`. If an audio file cannot be converted (for example, MP3 without `ffmpeg` or unsupported WAV compression), PocketSphinx is skipped with a warning and Faster-Whisper/fallback remains available.
- **Optional PocketSphinx (English):** Install separately via `pip install pocketsphinx` for lightweight English forced alignment (`verified_forced_alignment: true`).
- **Timing Sources Explained:**
  - `elevenlabs_character_alignment` / `derived_word_timestamps`: Word timings derived from ElevenLabs `/with-timestamps` character alignment.
  - `faster-whisper` (`derived_word_timestamps`, `verified_forced_alignment: false`): Transcription timestamps reconciled against your script; mismatch warnings are preserved and missing words are interpolated.
  - `estimated_fallback` (`estimated: true`): Syllable/duration estimate used when no ASR/character timing is available.
- **Transactional Rollback:** `apply_audio_to_story()` stages and validates `voice.*`, `timeline.ts`, and `set.tsx` first, backs up existing files, and restores all previous files automatically if any commit step fails.
- **Local Studio vs. CI:** `voice_studio.py` is a local-only app (`127.0.0.1:4173`). GitHub Actions (`ci.yml`) runs `test_universal.py --no-still` with isolated in-process mocks and does not require a running local Voice Studio server or live ElevenLabs API key.

## v2.5.6.1 Targeted Audio Quality & Security Improvements
- **FFmpeg-free WAV Anti-Aliasing Resampler (`src/engine/tools/align.py`):** Replaced linear interpolation in `_convert_pcm_wav_to_16k_mono_stdlib()` with a Blackman-windowed sinc FIR low-pass resampler (~6.8 kHz cutoff < 8 kHz Nyquist) while preserving bit-exact 16 kHz mono 16-bit PCM pass-through and FFmpeg conversion.
- **Local Voice Studio Token Hardening (`src/engine/tools/voice_studio.py`):** Uses constant-time `secrets.compare_digest()` for `X-Studio-Token` verification and explicitly rejects tokens passed in URL query parameters.
- **Expanded Verification (`src/engine/tools/test_universal.py`):** Added non-silent multi-frequency WAV anti-aliasing measurements (Goertzel/sinusoidal projection, RMS, peak, duration) and live local HTTP token/query-param security tests.

## v2.5.6.1 Targeted Resampling & API Security Refinement
- **Kaiser-Windowed Polyphase FIR Resampler (`src/engine/tools/align.py`):** Upgraded FFmpeg-free WAV downsampling to a Kaiser-windowed (`beta=6.0`, `m_out=28`, 512-phase table) FIR resampler with ~7550 Hz cutoff, preserving speech passband through 7.5 kHz while keeping >65 dB aliasing rejection above 8.1 kHz.
- **GET API Token Protection (`src/engine/tools/voice_studio.py`):** All `GET /api/*` endpoints (`/api/config`, `/api/stories`, `/api/voices`, `/api/models`, `/api/usage`, `/api/audio/{id}`) now require `X-Studio-Token` via `secrets.compare_digest()`; frontend `showPreview` fetches audio via `X-Studio-Token` + Blob URL. Only `GET /` (the static localhost UI shell, still guarded by `Host`/`Origin` and query-param token rejection) is deliberately public so the browser can load the app.
- **Expanded Audio Quality & Security Suite (`src/engine/tools/test_universal.py`):** Added 11-frequency sweep (1–12 kHz) at multiple amplitudes, 5s conversion benchmark, and explicit GET/POST/DELETE token tests.
