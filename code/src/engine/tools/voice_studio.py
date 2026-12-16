#!/usr/bin/env python3
"""Optional AI Voice Studio & ElevenLabs TTS backend for Ricks Clips / Animated Shorts Kit.

Runs a local web studio (default http://127.0.0.1:4173) using Python stdlib only.
- Supports ElevenLabs /with-timestamps endpoint with automatic fallback to ordinary TTS.
- Strips [scene] markers from TTS requests while preserving original script markers for timeline.py.
- Validates Host/Origin, session token, story IDs, and filenames against path traversal.
- Never exposes, logs, or hardcodes API keys in frontend code or project source files.
"""
from __future__ import annotations

import argparse
import base64
import io
import json
import os
import re
import secrets
import shutil
import subprocess
import sys
import tempfile
import urllib.error
import urllib.parse
import urllib.request
import uuid
import wave
from http import HTTPStatus
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from typing import Any

TOOLS_DIR = Path(__file__).resolve().parent
ENGINE_DIR = TOOLS_DIR.parent
SRC_DIR = ENGINE_DIR.parent
CODE_DIR = SRC_DIR.parent
VIDEOS_DIR = SRC_DIR / "videos"
PUBLIC_DIR = CODE_DIR / "public"

sys.path.insert(0, str(TOOLS_DIR))
import align  # noqa: E402

ELEVENLABS_BASE_URL = "https://api.elevenlabs.io/v1"
DEFAULT_MODELS = [
    {"model_id": "eleven_multilingual_v2", "name": "Eleven Multilingual v2"},
    {"model_id": "eleven_flash_v2_5", "name": "Eleven Flash v2.5"},
    {"model_id": "eleven_turbo_v2_5", "name": "Eleven Turbo v2.5"},
]
LOCAL_SESSION_TOKEN = secrets.token_hex(24)
ALLOWED_LOCAL_HOSTS = {"127.0.0.1", "localhost", "::1", "[::1]"}
STORY_ID_RE = re.compile(r"^[A-Za-z0-9_-]{1,64}$")
AUDIO_ID_RE = re.compile(r"^[A-Za-z0-9._-]{1,128}$")


class ElevenLabsError(RuntimeError):
    def __init__(self, message: str, status_code: int = 500):
        super().__init__(message)
        self.status_code = status_code


def get_config_path() -> Path:
    override = os.environ.get("RICKS_CLIPS_VOICE_CONFIG", "").strip()
    if override:
        return Path(override).expanduser()
    return Path.home() / ".config" / "ricks-clips" / "elevenlabs.json"


def get_preview_dir() -> Path:
    override = os.environ.get("RICKS_CLIPS_VOICE_PREVIEW_DIR", "").strip()
    p = Path(override) if override else Path(tempfile.gettempdir()) / "ricks_clips_voice_studio"
    p.mkdir(parents=True, exist_ok=True)
    return p


def load_api_key() -> tuple[str | None, str]:
    env_key = os.environ.get("ELEVENLABS_API_KEY", "").strip()
    if env_key:
        return env_key, "env"
    cfg_path = get_config_path()
    if cfg_path.is_file():
        try:
            data = json.loads(cfg_path.read_text(encoding="utf-8"))
            key = str(data.get("api_key", "")).strip()
            if key:
                return key, "config"
        except Exception:
            pass
    return None, "none"


def save_api_key(api_key: str) -> Path:
    clean = (api_key or "").strip()
    if not clean:
        raise ValueError("API key cannot be empty.")
    cfg_path = get_config_path()
    cfg_path.parent.mkdir(parents=True, exist_ok=True)
    try:
        os.chmod(cfg_path.parent, 0o700)
    except OSError:
        pass
    tmp_cfg = cfg_path.with_suffix(".tmp")
    tmp_cfg.write_text(json.dumps({"api_key": clean}, indent=2) + "\n", encoding="utf-8")
    try:
        os.chmod(tmp_cfg, 0o600)
    except OSError:
        pass
    os.replace(tmp_cfg, cfg_path)
    return cfg_path


def clear_api_key() -> None:
    cfg_path = get_config_path()
    if cfg_path.is_file():
        cfg_path.unlink()


def get_key_status() -> dict[str, Any]:
    key, source = load_api_key()
    return {
        "configured": bool(key),
        "source": source,
    }


def _clamp(val: Any, lo: float, hi: float, default: float) -> float:
    try:
        f = float(val)
    except (TypeError, ValueError):
        return default
    return max(lo, min(hi, f))


def _classify_http_error(code: int, body_bytes: bytes) -> ElevenLabsError:
    detail = ""
    try:
        parsed = json.loads(body_bytes.decode("utf-8", errors="ignore"))
        if isinstance(parsed, dict):
            det = parsed.get("detail")
            if isinstance(det, dict):
                detail = str(det.get("message") or det.get("status") or "")
            elif isinstance(det, str):
                detail = det
    except Exception:
        pass

    lower = detail.lower()
    if code == 401 or "invalid_api_key" in lower or "unauthorized" in lower:
        return ElevenLabsError("Invalid ElevenLabs API key.", 401)
    if code == 402 or "quota" in lower or "credit" in lower or "insufficient" in lower:
        return ElevenLabsError("Insufficient ElevenLabs credits or quota exceeded.", 402)
    if code == 429 or "rate" in lower:
        return ElevenLabsError("ElevenLabs rate limit exceeded. Please wait and try again.", 429)
    if code == 404 or "voice_not_found" in lower:
        return ElevenLabsError("Invalid or unavailable ElevenLabs voice ID.", 404)
    msg = f"ElevenLabs API error ({code})"
    if detail:
        msg += f": {detail}"
    return ElevenLabsError(msg, code)


def characters_to_word_timestamps(alignment_data: dict[str, Any] | None) -> list[dict[str, Any]]:
    """Convert ElevenLabs character-level alignment into monotonic word-level caption timing.

    Preserves punctuation and sentence boundaries; handles spaces and missing timestamps safely.
    """
    if not isinstance(alignment_data, dict):
        return []
    chars = alignment_data.get("characters") or []
    starts = alignment_data.get("character_start_times_seconds") or []
    ends = alignment_data.get("character_end_times_seconds") or []
    if not chars:
        return []

    words: list[dict[str, Any]] = []
    cur_chars: list[str] = []
    cur_start: float | None = None
    cur_end: float | None = None
    last_time = 0.0

    for i, ch in enumerate(chars):
        s_raw = starts[i] if i < len(starts) else None
        e_raw = ends[i] if i < len(ends) else None
        s_val = float(s_raw) if isinstance(s_raw, (int, float)) else None
        e_val = float(e_raw) if isinstance(e_raw, (int, float)) else None
        if s_val is not None:
            last_time = max(last_time, s_val)
        if e_val is not None:
            last_time = max(last_time, e_val)

        if str(ch).isspace():
            if cur_chars:
                ws = cur_start if cur_start is not None else last_time
                we = cur_end if cur_end is not None else (ws + 0.05)
                words.append({"w": "".join(cur_chars), "s": ws, "e": we})
                cur_chars, cur_start, cur_end = [], None, None
            continue

        cur_chars.append(str(ch))
        if cur_start is None:
            cur_start = s_val if s_val is not None else last_time
        if e_val is not None:
            cur_end = max(cur_end or 0.0, e_val)
        elif s_val is not None:
            cur_end = max(cur_end or 0.0, s_val + 0.04)

    if cur_chars:
        ws = cur_start if cur_start is not None else last_time
        we = cur_end if cur_end is not None else (ws + 0.05)
        words.append({"w": "".join(cur_chars), "s": ws, "e": we})

    return align.sanitize_word_timestamps(words)


class ElevenLabsClient:
    def __init__(self, api_key: str | None = None, base_url: str = ELEVENLABS_BASE_URL, timeout: int = 45):
        self.api_key = (api_key or "").strip() or (load_api_key()[0] or "")
        self.base_url = base_url.rstrip("/")
        self.timeout = timeout

    def _require_key(self) -> str:
        if not self.api_key:
            raise ElevenLabsError(
                "Missing ElevenLabs API key. Enter and save your key or use Manual Audio Import.",
                400,
            )
        return self.api_key

    def _request(self, path: str, method: str = "GET", payload: dict[str, Any] | None = None, accept: str = "application/json") -> bytes:
        key = self._require_key()
        url = f"{self.base_url}{path}"
        headers = {
            "xi-api-key": key,
            "Accept": accept,
        }
        data = None
        if payload is not None:
            headers["Content-Type"] = "application/json"
            data = json.dumps(payload).encode("utf-8")
        req = urllib.request.Request(url, data=data, headers=headers, method=method)
        try:
            with urllib.request.urlopen(req, timeout=self.timeout) as resp:
                return resp.read()
        except urllib.error.HTTPError as exc:
            body = b""
            try:
                body = exc.read()
            except Exception:
                pass
            raise _classify_http_error(exc.code, body) from exc
        except urllib.error.URLError as exc:
            raise ElevenLabsError(f"Unable to reach ElevenLabs API: {exc.reason}", 502) from exc
        except Exception as exc:
            raise ElevenLabsError(f"ElevenLabs request failed: {type(exc).__name__}", 502) from exc

    def list_voices(self) -> list[dict[str, Any]]:
        raw = json.loads(self._request("/voices").decode("utf-8"))
        voices = []
        for v in raw.get("voices", []):
            voices.append({
                "voice_id": v.get("voice_id", ""),
                "name": v.get("name", "Unnamed"),
                "category": v.get("category", ""),
                "labels": v.get("labels", {}),
                "preview_url": v.get("preview_url", ""),
            })
        return voices

    def list_models(self) -> list[dict[str, Any]]:
        raw = json.loads(self._request("/models").decode("utf-8"))
        models = []
        if isinstance(raw, list):
            for m in raw:
                if m.get("can_do_text_to_speech", True):
                    models.append({
                        "model_id": m.get("model_id", ""),
                        "name": m.get("name", m.get("model_id", "")),
                    })
        return models or DEFAULT_MODELS

    def get_usage(self) -> dict[str, Any]:
        raw = json.loads(self._request("/user/subscription").decode("utf-8"))
        return {
            "tier": raw.get("tier", "unknown"),
            "character_count": int(raw.get("character_count", 0) or 0),
            "character_limit": int(raw.get("character_limit", 0) or 0),
        }

    def _build_tts_payload(
        self,
        voice_id: str,
        text: str,
        model_id: str = "eleven_multilingual_v2",
        stability: float = 0.5,
        similarity_boost: float = 0.75,
        speed: float = 1.0,
    ) -> tuple[str, dict[str, Any]]:
        vid = (voice_id or "").strip()
        if not vid:
            raise ElevenLabsError("Please select a voice.", 400)
        spoken_text = align.strip_scene_markers(text)
        if not spoken_text:
            raise ElevenLabsError("Narration script has no spoken text after removing scene markers.", 400)
        payload = {
            "text": spoken_text,
            "model_id": (model_id or "eleven_multilingual_v2").strip(),
            "voice_settings": {
                "stability": _clamp(stability, 0.0, 1.0, 0.5),
                "similarity_boost": _clamp(similarity_boost, 0.0, 1.0, 0.75),
                "speed": _clamp(speed, 0.7, 1.2, 1.0),
            },
        }
        return vid, payload

    def generate_speech(
        self,
        voice_id: str,
        text: str,
        model_id: str = "eleven_multilingual_v2",
        stability: float = 0.5,
        similarity_boost: float = 0.75,
        speed: float = 1.0,
        output_format: str = "mp3_44100_128",
    ) -> bytes:
        vid, payload = self._build_tts_payload(voice_id, text, model_id, stability, similarity_boost, speed)
        query = urllib.parse.urlencode({"output_format": output_format})
        accept = "audio/mpeg" if output_format.startswith("mp3") else "application/octet-stream"
        return self._request(f"/text-to-speech/{urllib.parse.quote(vid)}?{query}", method="POST", payload=payload, accept=accept)

    def generate_speech_with_timestamps(
        self,
        voice_id: str,
        text: str,
        model_id: str = "eleven_multilingual_v2",
        stability: float = 0.5,
        similarity_boost: float = 0.75,
        speed: float = 1.0,
        output_format: str = "mp3_44100_128",
    ) -> dict[str, Any]:
        vid, payload = self._build_tts_payload(voice_id, text, model_id, stability, similarity_boost, speed)
        query = urllib.parse.urlencode({"output_format": output_format})
        raw = json.loads(
            self._request(
                f"/text-to-speech/{urllib.parse.quote(vid)}/with-timestamps?{query}",
                method="POST",
                payload=payload,
                accept="application/json",
            ).decode("utf-8")
        )
        audio_b64 = raw.get("audio_base64")
        if not audio_b64:
            raise ElevenLabsError("ElevenLabs timestamp response missing audio_base64.", 502)
        audio_bytes = base64.b64decode(audio_b64)
        alignment_raw = raw.get("alignment") or raw.get("normalized_alignment")
        words = characters_to_word_timestamps(alignment_raw)
        return {
            "audio_bytes": audio_bytes,
            "words": words,
            "alignment_source": "elevenlabs_character_alignment" if words else "estimated_fallback",
            "word_timing_source": "derived_word_timestamps" if words else "estimated_fallback",
        }


def generate_tts_with_fallback(
    client: Any,
    voice_id: str,
    text: str,
    model_id: str = "eleven_multilingual_v2",
    stability: float = 0.5,
    similarity_boost: float = 0.75,
    speed: float = 1.0,
    output_format: str = "mp3_44100_128",
) -> dict[str, Any]:
    """Try official /with-timestamps first; fall back to ordinary TTS if timestamp endpoint fails."""
    warnings: list[str] = []
    if hasattr(client, "generate_speech_with_timestamps"):
        try:
            res = client.generate_speech_with_timestamps(
                voice_id=voice_id,
                text=text,
                model_id=model_id,
                stability=stability,
                similarity_boost=similarity_boost,
                speed=speed,
                output_format=output_format,
            )
            if res.get("words"):
                return {**res, "warnings": warnings}
            warnings.append("ElevenLabs timestamp endpoint returned no character alignment; using estimated_fallback.")
            return {
                "audio_bytes": res["audio_bytes"],
                "words": [],
                "alignment_source": "estimated_fallback",
                "word_timing_source": "estimated_fallback",
                "warnings": warnings,
            }
        except ElevenLabsError as exc:
            # Propagate auth/credits/missing-key errors immediately without masking them
            if exc.status_code in (400, 401, 402, 404, 429):
                raise
            warnings.append(f"Timestamp endpoint failed ({exc}); fell back to ordinary TTS.")
        except Exception as exc:
            warnings.append(f"Timestamp endpoint failed ({type(exc).__name__}); fell back to ordinary TTS.")

    audio_bytes = client.generate_speech(
        voice_id=voice_id,
        text=text,
        model_id=model_id,
        stability=stability,
        similarity_boost=similarity_boost,
        speed=speed,
        output_format=output_format,
    )
    return {
        "audio_bytes": audio_bytes,
        "words": [],
        "alignment_source": "estimated_fallback",
        "word_timing_source": "estimated_fallback",
        "warnings": warnings,
    }


def validate_story_id(story_id: str) -> Path:
    clean = (story_id or "").strip()
    if not STORY_ID_RE.fullmatch(clean):
        raise ValueError(f"Invalid story ID: {story_id!r}")
    base = VIDEOS_DIR.resolve()
    target = (base / clean).resolve()
    if target.parent != base or not (target / "set.tsx").is_file():
        raise FileNotFoundError(f"Story '{clean}' not found.")
    return target


def validate_audio_id(audio_id: str) -> Path:
    clean = (audio_id or "").strip()
    if not AUDIO_ID_RE.fullmatch(clean) or ".." in clean:
        raise ValueError(f"Invalid audio ID: {audio_id!r}")
    base = get_preview_dir().resolve()
    target = (base / clean).resolve()
    if target.parent != base:
        raise ValueError(f"Invalid audio path: {audio_id!r}")
    return target


def validate_audio_bytes(audio_bytes: bytes, ext: str) -> None:
    clean_ext = ext.lower().lstrip(".")
    if clean_ext not in ("mp3", "wav"):
        raise ValueError("Only MP3 and WAV formats are supported.")
    if not audio_bytes or len(audio_bytes) < 16:
        raise ValueError("Audio file is empty or too small.")
    if clean_ext == "wav":
        if not (audio_bytes[:4] == b"RIFF" and audio_bytes[8:12] == b"WAVE"):
            raise ValueError("Invalid WAV file header.")
        try:
            with wave.open(io.BytesIO(audio_bytes), "rb") as wf:
                if wf.getnframes() <= 0:
                    raise ValueError("WAV file contains zero audio frames.")
        except wave.Error as exc:
            raise ValueError(f"Corrupt WAV audio: {exc}") from exc
    elif clean_ext == "mp3":
        has_id3 = audio_bytes[:3] == b"ID3"
        has_sync = audio_bytes[0] == 0xFF and (audio_bytes[1] & 0xE0) == 0xE0
        if not (has_id3 or has_sync):
            raise ValueError("Invalid MP3 file header.")


def wrap_pcm_to_wav(pcm_bytes: bytes, sample_rate: int = 44100, channels: int = 1) -> bytes:
    """Wrap raw 16-bit signed little-endian PCM into WAV (uses FFmpeg if available, else Python wave)."""
    ffmpeg = shutil.which("ffmpeg")
    if ffmpeg:
        with tempfile.TemporaryDirectory() as tmp:
            raw_pcm = Path(tmp) / "raw.pcm"
            wav_out = Path(tmp) / "out.wav"
            raw_pcm.write_bytes(pcm_bytes)
            p = subprocess.run(
                [ffmpeg, "-y", "-f", "s16le", "-ar", str(sample_rate), "-ac", str(channels), "-i", str(raw_pcm), str(wav_out)],
                capture_output=True,
            )
            if p.returncode == 0 and wav_out.is_file():
                return wav_out.read_bytes()
    buf = io.BytesIO()
    with wave.open(buf, "wb") as wf:
        wf.setnchannels(channels)
        wf.setsampwidth(2)
        wf.setframerate(sample_rate)
        wf.writeframes(pcm_bytes)
    return buf.getvalue()


def list_stories() -> list[str]:
    if not VIDEOS_DIR.is_dir():
        return []
    return sorted(p.name for p in VIDEOS_DIR.iterdir() if p.is_dir() and (p / "set.tsx").is_file())


def probe_duration(audio_path: Path) -> float:
    ffprobe = shutil.which("ffprobe")
    if ffprobe:
        p = subprocess.run(
            [ffprobe, "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", str(audio_path)],
            capture_output=True, text=True,
        )
        if p.returncode == 0 and p.stdout.strip():
            return round(float(p.stdout.strip()), 3)
    if audio_path.suffix.lower() == ".wav":
        with wave.open(str(audio_path), "rb") as wf:
            return round(wf.getnframes() / float(wf.getframerate() or 16000), 3)
    raise RuntimeError(f"ffprobe is required to measure non-WAV audio duration: {audio_path.name}")


def save_preview_audio(
    audio_bytes: bytes,
    ext: str = "mp3",
    alignment_meta: dict[str, Any] | None = None,
) -> tuple[str, Path, float]:
    clean_ext = ext.lower().lstrip(".")
    validate_audio_bytes(audio_bytes, clean_ext)
    name = f"voice_{uuid.uuid4().hex[:12]}.{clean_ext}"
    out_path = get_preview_dir() / name
    tmp_path = out_path.with_suffix(f".{clean_ext}.tmp")
    tmp_path.write_bytes(audio_bytes)
    os.replace(tmp_path, out_path)
    dur = probe_duration(out_path)
    if alignment_meta is not None:
        meta_path = get_preview_dir() / f"{name}.align.json"
        meta_tmp = meta_path.with_suffix(".tmp")
        meta_tmp.write_text(json.dumps(alignment_meta, ensure_ascii=False), encoding="utf-8")
        os.replace(meta_tmp, meta_path)
    return name, out_path, dur


def update_set_audio(set_path: Path, voice_rel: str, voice_at: float = 0.0) -> None:
    text = set_path.read_text(encoding="utf-8")
    offset = round(max(0.0, float(voice_at or 0.0)), 3)

    if re.search(r"voice\s*:\s*(?:null|'[^']*'|\"[^\"]*\")", text):
        text = re.sub(r"(voice\s*:\s*)(?:null|'[^']*'|\"[^\"]*\")", rf"\1'{voice_rel}'", text, count=1)
    else:
        raise ValueError(f"Could not find AUDIO.voice field in {set_path}")

    if re.search(r"voiceAt\s*:\s*[-0-9.]+", text):
        text = re.sub(r"(voiceAt\s*:\s*)[-0-9.]+", rf"\g<1>{offset}", text, count=1)
    else:
        text = re.sub(r"(voice\s*:\s*'[^']*')", rf"\1, voiceAt: {offset}", text, count=1)

    tmp_set = set_path.with_suffix(".tsx.tmp")
    tmp_set.write_text(text, encoding="utf-8")
    os.replace(tmp_set, set_path)


def apply_audio_to_story(
    audio_path: Path,
    story_id: str,
    script_text: str,
    lang: str = "en",
    offset_sec: float = 0.0,
    backend: str = "auto",
) -> dict[str, Any]:
    story_dir = validate_story_id(story_id)
    clean_story = story_dir.name
    set_path = story_dir / "set.tsx"
    timeline_path = story_dir / "timeline.ts"

    ext = audio_path.suffix.lower().lstrip(".")
    if ext not in ("mp3", "wav"):
        raise ValueError("Supported audio formats are .mp3 and .wav.")
    validate_audio_bytes(audio_path.read_bytes(), ext)

    pub_story_dir = PUBLIC_DIR / clean_story
    pub_story_dir.mkdir(parents=True, exist_ok=True)
    target_audio = pub_story_dir / f"voice.{ext}"
    voice_rel = f"{clean_story}/voice.{ext}"

    clean_script = (script_text or "").strip() or "Narration audio."
    meta_path = audio_path.parent / f"{audio_path.name}.align.json"
    pre_align = None
    if meta_path.is_file():
        try:
            pre_align = json.loads(meta_path.read_text(encoding="utf-8"))
        except Exception:
            pre_align = None

    with tempfile.TemporaryDirectory() as tmp:
        tmp_dir = Path(tmp)
        script_file = tmp_dir / "script.txt"
        words_file = tmp_dir / "words.json"
        staged_audio = tmp_dir / f"voice.{ext}"
        staged_timeline = tmp_dir / "timeline.ts"
        backup_dir = tmp_dir / "backups"
        backup_dir.mkdir(parents=True, exist_ok=True)

        # 1. Stage and validate ALL new files before touching existing story files
        shutil.copy2(audio_path, staged_audio)
        validate_audio_bytes(staged_audio.read_bytes(), ext)
        dur = probe_duration(staged_audio)
        script_file.write_text(clean_script, encoding="utf-8")

        if pre_align and pre_align.get("words") and pre_align.get("alignment_source") == "elevenlabs_character_alignment":
            reconciled, match_ratio = align.reconcile_words_with_script(
                pre_align["words"],
                align.strip_scene_markers(clean_script),
                total_duration=dur,
            )
            word_tuples = [(x["w"], x["s"], x["e"]) for x in reconciled]
            res = {
                "words": reconciled,
                "chunks": align.chunk_captions(word_tuples),
                "alignment_mode": "derived_word_timestamps",
                "timing_source": "elevenlabs_character_alignment",
                "backend": "elevenlabs",
                "estimated": False,
                "verified_forced_alignment": False,
                "transcription_match_ratio": match_ratio,
                "lang": align.normalize_lang_code(lang),
                "warnings": pre_align.get("warnings", []),
            }
        else:
            res = align.align_words(str(staged_audio), clean_script, lang=lang, backend=backend)
            word_tuples = [(x["w"], x["s"], x["e"]) for x in res["words"]]
            res["chunks"] = align.chunk_captions(word_tuples)
            res.setdefault("timing_source", res["alignment_mode"])
            if pre_align and pre_align.get("warnings"):
                res["warnings"] = list(pre_align["warnings"]) + list(res.get("warnings", []))

        words_file.write_text(json.dumps(res, ensure_ascii=False), encoding="utf-8")
        cmd = [
            sys.executable,
            "-B",
            str(TOOLS_DIR / "timeline.py"),
            str(script_file),
            str(words_file),
            str(staged_audio),
            str(staged_timeline),
            "--offset",
            str(max(0.0, float(offset_sec or 0.0))),
        ]
        subprocess.run(cmd, check=True, capture_output=True, text=True)
        staged_timeline_text = staged_timeline.read_text(encoding="utf-8")
        if "export const WORDS" not in staged_timeline_text:
            raise RuntimeError("Generated timeline.ts failed validation.")

        # 2. Backup existing files before committing
        audio_existed = target_audio.is_file()
        timeline_existed = timeline_path.is_file()
        set_existed = set_path.is_file()
        if audio_existed:
            shutil.copy2(target_audio, backup_dir / f"voice.{ext}.bak")
        if timeline_existed:
            shutil.copy2(timeline_path, backup_dir / "timeline.ts.bak")
        if set_existed:
            shutil.copy2(set_path, backup_dir / "set.tsx.bak")

        # 3. Transactional commit with full rollback on any failure
        try:
            audio_tmp = target_audio.with_suffix(f".{ext}.tmp")
            shutil.copy2(staged_audio, audio_tmp)
            os.replace(audio_tmp, target_audio)

            tl_tmp = timeline_path.with_suffix(".ts.tmp")
            tl_tmp.write_text(staged_timeline_text, encoding="utf-8")
            os.replace(tl_tmp, timeline_path)

            update_set_audio(set_path, voice_rel, voice_at=offset_sec)
        except Exception:
            for leftover in (target_audio.with_suffix(f".{ext}.tmp"), timeline_path.with_suffix(".ts.tmp"), set_path.with_suffix(".tsx.tmp")):
                if leftover.exists():
                    leftover.unlink()
            if audio_existed:
                shutil.copy2(backup_dir / f"voice.{ext}.bak", target_audio)
            elif target_audio.exists():
                target_audio.unlink()
            if timeline_existed:
                shutil.copy2(backup_dir / "timeline.ts.bak", timeline_path)
            elif timeline_path.exists():
                timeline_path.unlink()
            if set_existed:
                shutil.copy2(backup_dir / "set.tsx.bak", set_path)
            raise

    return {
        "story": clean_story,
        "voice_path": f"public/{voice_rel}",
        "voice_rel": voice_rel,
        "voice_at": round(max(0.0, float(offset_sec or 0.0)), 3),
        "duration": dur,
        "alignment_mode": res["alignment_mode"],
        "timing_source": res.get("timing_source", res["alignment_mode"]),
        "backend": res["backend"],
        "estimated": res["estimated"],
        "lang": res["lang"],
        "words": len(res["words"]),
        "chunks": len(res["chunks"]),
        "warnings": res.get("warnings", []),
    }


def is_allowed_host_and_origin(host_header: str | None, origin_header: str | None) -> bool:
    if host_header:
        parsed_host = urllib.parse.urlparse(f"http://{host_header}").hostname or ""
        if parsed_host.lower() not in ALLOWED_LOCAL_HOSTS:
            return False
    if origin_header:
        parsed_origin = urllib.parse.urlparse(origin_header)
        if (parsed_origin.hostname or "").lower() not in ALLOWED_LOCAL_HOSTS:
            return False
    return True


STUDIO_HTML = """<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width,initial-scale=1" />
<title>Ricks Clips — AI Voice Studio</title>
<style>
  :root { color-scheme: dark; --bg: #0f1117; --card: #181b24; --border: #2a2f3d; --text: #eef1f7; --muted: #9aa3b2; --accent: #ff5e36; --ok: #2ecc71; --err: #ff5c5c; }
  body { margin: 0; font-family: system-ui, -apple-system, sans-serif; background: var(--bg); color: var(--text); padding: 20px; }
  .wrap { max-width: 820px; margin: 0 auto; display: grid; gap: 16px; }
  .card { background: var(--card); border: 1px solid var(--border); border-radius: 12px; padding: 16px; }
  h1 { margin: 0 0 4px; font-size: 22px; }
  h2 { margin: 0 0 12px; font-size: 16px; color: var(--muted); font-weight: 600; }
  label { display: block; font-size: 13px; color: var(--muted); margin: 10px 0 4px; }
  input, select, textarea { width: 100%; box-sizing: border-box; background: #10131a; color: var(--text); border: 1px solid var(--border); border-radius: 8px; padding: 9px 10px; font-size: 14px; }
  textarea { min-height: 110px; resize: vertical; }
  .row { display: grid; grid-template-columns: repeat(auto-fit, minmax(180px, 1fr)); gap: 12px; }
  .actions { display: flex; flex-wrap: wrap; gap: 10px; margin-top: 12px; align-items: center; }
  button { background: var(--accent); color: #fff; border: 0; border-radius: 8px; padding: 10px 16px; font-weight: 600; cursor: pointer; font-size: 14px; }
  button.secondary { background: #262b38; }
  button:disabled { opacity: 0.55; cursor: not-allowed; }
  .status { font-size: 13px; padding: 10px 12px; border-radius: 8px; background: #10131a; border: 1px solid var(--border); white-space: pre-wrap; }
  .status.ok { border-color: var(--ok); color: var(--ok); }
  .status.err { border-color: var(--err); color: var(--err); }
  .pill { display: inline-block; font-size: 12px; padding: 3px 8px; border-radius: 999px; background: #262b38; color: var(--muted); }
  audio { width: 100%; margin-top: 10px; }
</style>
</head>
<body>
<div class="wrap">
  <div class="card">
    <h1>AI Voice Studio</h1>
    <div class="pill" id="keyBadge">Checking API key...</div>
    <div class="pill" id="usageBadge">Usage: N/A</div>
    <label for="provider">Voice Provider</label>
    <select id="provider">
      <option value="elevenlabs">ElevenLabs Text-to-Speech</option>
      <option value="manual">Manual Audio Import (MP3 / WAV Fallback)</option>
    </select>
  </div>

  <div class="card" id="elevenCard">
    <h2>ElevenLabs Configuration &amp; Voice Controls</h2>
    <label for="apiKey">ElevenLabs API Key (saved securely on backend only)</label>
    <div class="actions" style="margin-top:4px;">
      <input id="apiKey" type="password" placeholder="Enter ElevenLabs API key..." style="flex:1; min-width:220px;" />
      <button type="button" id="saveKeyBtn">Save Key</button>
      <button type="button" class="secondary" id="clearKeyBtn">Clear Key</button>
    </div>
    <div class="row">
      <div>
        <label for="voiceSelect">Voice Selection</label>
        <select id="voiceSelect"><option value="">Load voices with API key...</option></select>
      </div>
      <div>
        <label for="modelSelect">Model Selection</label>
        <select id="modelSelect"></select>
      </div>
      <div>
        <label for="formatSelect">Audio Format</label>
        <select id="formatSelect">
          <option value="mp3_44100_128">MP3 (44.1kHz)</option>
          <option value="pcm_44100">WAV (PCM 44.1kHz)</option>
        </select>
      </div>
    </div>
    <div class="row">
      <div>
        <label for="stability">Stability: <span id="stabilityVal">0.50</span></label>
        <input id="stability" type="range" min="0" max="1" step="0.05" value="0.5" />
      </div>
      <div>
        <label for="similarity">Similarity Boost: <span id="similarityVal">0.75</span></label>
        <input id="similarity" type="range" min="0" max="1" step="0.05" value="0.75" />
      </div>
      <div>
        <label for="speed">Speed: <span id="speedVal">1.00</span></label>
        <input id="speed" type="range" min="0.7" max="1.2" step="0.05" value="1.0" />
      </div>
    </div>
  </div>

  <div class="card" id="manualCard" style="display:none;">
    <h2>Manual Audio Import (No API Key Required)</h2>
    <label for="manualFile">Select MP3 or WAV Narration File</label>
    <input id="manualFile" type="file" accept=".mp3,.wav,audio/mpeg,audio/wav" />
    <div class="actions">
      <button type="button" id="uploadManualBtn">Load Local Audio</button>
    </div>
  </div>

  <div class="card">
    <h2>Narration Script &amp; Preview</h2>
    <label for="scriptText">Narration Text Editor (scene markers like [intro] are preserved for timeline, stripped from TTS)</label>
    <textarea id="scriptText" placeholder="Enter narration script (supports [intro], [scene 1], [camera zoom] markers)..."></textarea>
    <div class="actions">
      <button type="button" id="generateBtn">Generate Voice</button>
      <a id="downloadLink" style="display:none; color:#fff; text-decoration:none; background:#262b38; padding:10px 14px; border-radius:8px; font-size:14px;" download>Download Audio</a>
    </div>
    <audio id="audioPlayer" controls style="display:none;"></audio>
  </div>

  <div class="card">
    <h2>Animation Timeline Integration</h2>
    <div class="row">
      <div>
        <label for="storySelect">Target Story</label>
        <select id="storySelect"></select>
      </div>
      <div>
        <label for="langSelect">Caption Alignment Language</label>
        <select id="langSelect">
          <option value="en">English (en)</option>
          <option value="tl">Filipino / Tagalog (tl)</option>
          <option value="es">Spanish (es)</option>
        </select>
      </div>
      <div>
        <label for="offsetInput">Audio Offset in Timeline (seconds)</label>
        <input id="offsetInput" type="number" min="0" step="0.1" value="0" />
      </div>
    </div>
    <div class="actions">
      <button type="button" id="applyBtn" disabled>Attach to Story Timeline</button>
    </div>
  </div>

  <div class="status" id="statusBox">Ready.</div>
</div>
<script>
const STUDIO_TOKEN = __STUDIO_TOKEN__;
let currentAudioId = null;
let currentBlobUrl = null;
const $ = (id) => document.getElementById(id);
const setStatus = (msg, cls='') => { const b = $('statusBox'); b.className = 'status ' + cls; b.textContent = msg; };

['stability','similarity','speed'].forEach(id => {
  $(id).addEventListener('input', () => $(id + 'Val').textContent = Number($(id).value).toFixed(2));
});
$('provider').addEventListener('change', () => {
  const manual = $('provider').value === 'manual';
  $('elevenCard').style.display = manual ? 'none' : 'block';
  $('manualCard').style.display = manual ? 'block' : 'none';
  $('generateBtn').style.display = manual ? 'none' : 'inline-block';
});

async function api(path, opts = {}) {
  const headers = Object.assign({'X-Studio-Token': STUDIO_TOKEN}, opts.headers || {});
  const res = await fetch(path, Object.assign({}, opts, {headers}));
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || ('Request failed: ' + res.status));
  return data;
}

async function refreshState() {
  const [cfg, stories] = await Promise.all([api('/api/config'), api('/api/stories')]);
  $('keyBadge').textContent = cfg.configured ? ('API Key: Saved (' + cfg.source + ')') : 'API Key: Not configured';
  $('storySelect').innerHTML = stories.stories.map(s => `<option value="${s}">${s}</option>`).join('') || '<option value="">No stories found</option>';
  if (cfg.configured) {
    try {
      const [voices, models, usage] = await Promise.all([api('/api/voices'), api('/api/models'), api('/api/usage').catch(() => null)]);
      $('voiceSelect').innerHTML = voices.voices.map(v => `<option value="${v.voice_id}">${v.name} (${v.category || 'voice'})</option>`).join('');
      $('modelSelect').innerHTML = models.models.map(m => `<option value="${m.model_id}">${m.name}</option>`).join('');
      if (usage && usage.character_limit) {
        $('usageBadge').textContent = `Usage: ${usage.character_count} / ${usage.character_limit} chars (${usage.tier})`;
      }
    } catch (e) { setStatus(e.message, 'err'); }
  } else {
    $('modelSelect').innerHTML = '<option value="eleven_multilingual_v2">Eleven Multilingual v2</option><option value="eleven_flash_v2_5">Eleven Flash v2.5</option><option value="eleven_turbo_v2_5">Eleven Turbo v2.5</option>';
  }
}

$('saveKeyBtn').onclick = async () => {
  try {
    await api('/api/config', { method: 'POST', headers: {'Content-Type':'application/json'}, body: JSON.stringify({ api_key: $('apiKey').value }) });
    $('apiKey').value = '';
    setStatus('API key saved securely on backend.', 'ok');
    await refreshState();
  } catch (e) { setStatus(e.message, 'err'); }
};

$('clearKeyBtn').onclick = async () => {
  try {
    await api('/api/config', { method: 'DELETE' });
    setStatus('Saved API key cleared.', 'ok');
    await refreshState();
  } catch (e) { setStatus(e.message, 'err'); }
};

async function showPreview(audioId, dur, timingSource = '') {
  currentAudioId = audioId;
  const url = '/api/audio/' + encodeURIComponent(audioId);
  const res = await fetch(url, { headers: { 'X-Studio-Token': STUDIO_TOKEN } });
  if (!res.ok) throw new Error('Failed to load audio preview (' + res.status + ')');
  const blob = await res.blob();
  if (currentBlobUrl) URL.revokeObjectURL(currentBlobUrl);
  currentBlobUrl = URL.createObjectURL(blob);
  $('audioPlayer').src = currentBlobUrl;
  $('audioPlayer').style.display = 'block';
  $('downloadLink').href = currentBlobUrl;
  $('downloadLink').download = audioId;
  $('downloadLink').style.display = 'inline-block';
  $('applyBtn').disabled = false;
  const srcNote = timingSource ? ` [Timing: ${timingSource}]` : '';
  setStatus(`Audio ready (${dur.toFixed(2)}s)${srcNote}. Preview or attach to timeline.`, 'ok');
}

$('generateBtn').onclick = async () => {
  try {
    setStatus('Generating speech with ElevenLabs...');
    $('generateBtn').disabled = true;
    const data = await api('/api/generate', {
      method: 'POST',
      headers: {'Content-Type':'application/json'},
      body: JSON.stringify({
        voice_id: $('voiceSelect').value,
        model_id: $('modelSelect').value,
        text: $('scriptText').value,
        stability: Number($('stability').value),
        similarity_boost: Number($('similarity').value),
        speed: Number($('speed').value),
        output_format: $('formatSelect').value,
      }),
    });
    await showPreview(data.audio_id, data.duration, data.word_timing_source);
  } catch (e) { setStatus(e.message, 'err'); }
  finally { $('generateBtn').disabled = false; }
};

$('uploadManualBtn').onclick = async () => {
  const f = $('manualFile').files[0];
  if (!f) return setStatus('Please select an MP3 or WAV file first.', 'err');
  try {
    setStatus('Importing local audio...');
    const buf = await f.arrayBuffer();
    let bin = '';
    const bytes = new Uint8Array(buf);
    for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
    const data = await api('/api/import-audio', {
      method: 'POST',
      headers: {'Content-Type':'application/json'},
      body: JSON.stringify({ filename: f.name, data_base64: btoa(bin) }),
    });
    await showPreview(data.audio_id, data.duration, 'manual_audio');
  } catch (e) { setStatus(e.message, 'err'); }
};

$('applyBtn').onclick = async () => {
  if (!currentAudioId) return;
  try {
    setStatus('Attaching audio & synchronizing captions...');
    const data = await api('/api/apply-timeline', {
      method: 'POST',
      headers: {'Content-Type':'application/json'},
      body: JSON.stringify({
        audio_id: currentAudioId,
        story: $('storySelect').value,
        script: $('scriptText').value,
        lang: $('langSelect').value,
        offset: Number($('offsetInput').value || 0),
      }),
    });
    setStatus(`Attached to ${data.story}: ${data.voice_path} (offset ${data.voice_at}s, ${data.duration}s)\\nAlignment: ${data.alignment_mode} (source=${data.timing_source}, backend=${data.backend}, estimated=${data.estimated}), ${data.words} words, ${data.chunks} captions.`, 'ok');
  } catch (e) { setStatus(e.message, 'err'); }
};

refreshState();
</script>
</body>
</html>
"""


def make_handler(client_factory=ElevenLabsClient, session_token: str = LOCAL_SESSION_TOKEN):
    class VoiceStudioHandler(BaseHTTPRequestHandler):
        def log_message(self, format: str, *args: Any) -> None:
            # Never log request bodies or credentials
            pass

        def _send_json(self, code: int, payload: dict[str, Any]) -> None:
            body = json.dumps(payload, ensure_ascii=False).encode("utf-8")
            self.send_response(code)
            self.send_header("Content-Type", "application/json; charset=utf-8")
            self.send_header("Content-Length", str(len(body)))
            self.end_headers()
            self.wfile.write(body)

        def _check_security(self, require_token: bool = False) -> bool:
            if not is_allowed_host_and_origin(self.headers.get("Host"), self.headers.get("Origin")):
                self._send_json(403, {"error": "Forbidden: invalid Host or Origin header."})
                return False
            parsed = urllib.parse.urlparse(self.path)
            qs = urllib.parse.parse_qs(parsed.query, keep_blank_values=True)
            if any(k.lower() in {"token", "studio_token", "x-studio-token"} for k in qs):
                self._send_json(403, {"error": "Forbidden: studio session token must not be passed in URL query parameters."})
                return False
            if require_token and session_token:
                provided = self.headers.get("X-Studio-Token", "")
                if not secrets.compare_digest(provided, session_token):
                    self._send_json(403, {"error": "Forbidden: missing or invalid local studio session token."})
                    return False
            return True

        def _read_json(self) -> dict[str, Any]:
            length = int(self.headers.get("Content-Length", "0") or 0)
            raw = self.rfile.read(length) if length > 0 else b"{}"
            return json.loads(raw.decode("utf-8"))

        def do_GET(self) -> None:
            parsed = urllib.parse.urlparse(self.path)
            path = parsed.path
            # Root UI page (GET /) is deliberately public on localhost so the browser can load the studio app;
            # all /api/* GET endpoints require X-Studio-Token (constant-time compared).
            if not self._check_security(require_token=(path != "/")):
                return
            try:
                if path == "/":
                    html = STUDIO_HTML.replace("__STUDIO_TOKEN__", json.dumps(session_token))
                    body = html.encode("utf-8")
                    self.send_response(HTTPStatus.OK)
                    self.send_header("Content-Type", "text/html; charset=utf-8")
                    self.send_header("Content-Length", str(len(body)))
                    self.end_headers()
                    self.wfile.write(body)
                elif path == "/api/config":
                    self._send_json(200, get_key_status())
                elif path == "/api/stories":
                    self._send_json(200, {"stories": list_stories()})
                elif path == "/api/voices":
                    self._send_json(200, {"voices": client_factory().list_voices()})
                elif path == "/api/models":
                    self._send_json(200, {"models": client_factory().list_models()})
                elif path == "/api/usage":
                    self._send_json(200, client_factory().get_usage())
                elif path.startswith("/api/audio/"):
                    raw_name = urllib.parse.unquote(path[len("/api/audio/"):])
                    fpath = validate_audio_id(raw_name)
                    if not fpath.is_file():
                        self._send_json(404, {"error": "Audio preview not found."})
                        return
                    data = fpath.read_bytes()
                    ctype = "audio/mpeg" if fpath.suffix.lower() == ".mp3" else "audio/wav"
                    self.send_response(200)
                    self.send_header("Content-Type", ctype)
                    self.send_header("Content-Length", str(len(data)))
                    qs = urllib.parse.parse_qs(parsed.query)
                    if qs.get("download", ["0"])[0] == "1":
                        self.send_header("Content-Disposition", f'attachment; filename="{fpath.name}"')
                    self.end_headers()
                    self.wfile.write(data)
                else:
                    self._send_json(404, {"error": "Not found."})
            except ElevenLabsError as exc:
                self._send_json(exc.status_code, {"error": str(exc)})
            except ValueError as exc:
                self._send_json(400, {"error": str(exc)})
            except Exception as exc:
                self._send_json(500, {"error": str(exc)})

        def do_POST(self) -> None:
            if not self._check_security(require_token=True):
                return
            path = urllib.parse.urlparse(self.path).path
            try:
                body = self._read_json()
                if path == "/api/config":
                    save_api_key(str(body.get("api_key", "")))
                    self._send_json(200, get_key_status())
                elif path == "/api/generate":
                    fmt = str(body.get("output_format", "mp3_44100_128"))
                    gen = generate_tts_with_fallback(
                        client_factory(),
                        voice_id=str(body.get("voice_id", "")),
                        text=str(body.get("text", "")),
                        model_id=str(body.get("model_id", "eleven_multilingual_v2")),
                        stability=body.get("stability", 0.5),
                        similarity_boost=body.get("similarity_boost", 0.75),
                        speed=body.get("speed", 1.0),
                        output_format=fmt,
                    )
                    audio_bytes = gen["audio_bytes"]
                    if fmt.startswith("pcm"):
                        audio_bytes = wrap_pcm_to_wav(audio_bytes)
                        ext = "wav"
                    else:
                        ext = "mp3"
                    align_meta = {
                        "words": gen["words"],
                        "alignment_source": gen["alignment_source"],
                        "word_timing_source": gen["word_timing_source"],
                        "warnings": gen.get("warnings", []),
                    }
                    audio_id, _, dur = save_preview_audio(audio_bytes, ext=ext, alignment_meta=align_meta)
                    self._send_json(
                        200,
                        {
                            "audio_id": audio_id,
                            "duration": dur,
                            "format": ext,
                            "alignment_source": gen["alignment_source"],
                            "word_timing_source": gen["word_timing_source"],
                            "warnings": gen.get("warnings", []),
                        },
                    )
                elif path == "/api/import-audio":
                    fname = str(body.get("filename", "narration.wav"))
                    ext = Path(fname).suffix.lower().lstrip(".")
                    raw_bytes = base64.b64decode(str(body.get("data_base64", "")))
                    audio_id, _, dur = save_preview_audio(raw_bytes, ext=ext)
                    self._send_json(200, {"audio_id": audio_id, "duration": dur, "format": ext})
                elif path == "/api/apply-timeline":
                    fpath = validate_audio_id(str(body.get("audio_id", "")))
                    if not fpath.is_file():
                        self._send_json(404, {"error": "Generated/imported audio not found."})
                        return
                    result = apply_audio_to_story(
                        audio_path=fpath,
                        story_id=str(body.get("story", "")),
                        script_text=str(body.get("script", "")),
                        lang=str(body.get("lang", "en")),
                        offset_sec=float(body.get("offset", 0.0) or 0.0),
                    )
                    self._send_json(200, result)
                else:
                    self._send_json(404, {"error": "Not found."})
            except ElevenLabsError as exc:
                self._send_json(exc.status_code, {"error": str(exc)})
            except FileNotFoundError as exc:
                self._send_json(404, {"error": str(exc)})
            except Exception as exc:
                self._send_json(400, {"error": str(exc)})

        def do_DELETE(self) -> None:
            if not self._check_security(require_token=True):
                return
            path = urllib.parse.urlparse(self.path).path
            if path == "/api/config":
                clear_api_key()
                self._send_json(200, get_key_status())
            else:
                self._send_json(404, {"error": "Not found."})

    return VoiceStudioHandler


def main() -> None:
    ap = argparse.ArgumentParser(description="Ricks Clips AI Voice Studio (ElevenLabs + Manual Fallback)")
    ap.add_argument("--host", default="127.0.0.1")
    ap.add_argument("--port", type=int, default=4173)
    ns = ap.parse_args()
    if ns.host not in ALLOWED_LOCAL_HOSTS:
        raise SystemExit(f"Refusing to bind non-localhost host '{ns.host}'. Use 127.0.0.1.")
    srv = ThreadingHTTPServer((ns.host, ns.port), make_handler())
    print(f"Ricks Clips AI Voice Studio running at http://{ns.host}:{ns.port}")
    try:
        srv.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        srv.server_close()


if __name__ == "__main__":
    main()
