#!/usr/bin/env python3
"""ENGINE tool: multilingual voice alignment (optional faster-whisper, pocketsphinx, or estimated fallback).

Usage:
  python3 align.py <audio.wav> "<script text>" <out_words.json> [--lang en|tl|es] [--backend auto|faster-whisper|pocketsphinx|fallback] [--model small] [--device cpu] [--allow-download]
"""
import difflib, json, math, os, re, shutil, struct, subprocess, sys, tempfile, wave
from pathlib import Path

KEEP_WITH_NEXT = {
    'the', 'a', 'an', 'in', 'on', 'at', 'to', 'for', 'of', 'with', 'and', 'but', 'or', 'is', 'are', 'was',
    'ang', 'ng', 'sa', 'na', 'at', 'ay', 'mga', 'si', 'ni', 'kay', 'para', 'kung', 'kapag', 'dahil', 'pero',
    'el', 'la', 'los', 'las', 'de', 'del', 'y', 'o', 'en', 'con', 'le', 'les', 'et', 'ou', 'dan', 'yang', 'di',
}

SCENE_MARKER_RE = re.compile(r'\[[A-Za-z0-9_ \t:-]{1,64}\]')

def strip_scene_markers(script_text):
    """Remove non-spoken bracketed scene/shot/camera markers like [intro], [scene 1], [camera zoom] while preserving dialogue."""
    cleaned = SCENE_MARKER_RE.sub(' ', str(script_text or ''))
    return re.sub(r'\s+', ' ', cleaned).strip()

def normalize_lang_code(lang):
    code = (lang or 'en').strip().lower()
    if code in ('fil', 'filipino', 'tagalog', 'tl-ph'):
        return 'tl'
    if code in ('en-us', 'en-gb', 'english'):
        return 'en'
    if code in ('es-es', 'es-mx', 'spanish', 'espanol', 'español'):
        return 'es'
    return code

def chunk_captions(words, max_words=3, pause_gap=0.25):
    """Pause-aware, grammar-aware multilingual caption chunker."""
    chunks, start = [], 0
    while start < len(words):
        end = min(start + max_words - 1, len(words) - 1)
        paused = False
        for j in range(start, end + 1):
            w = words[j][0].strip()
            if w.endswith(('.', '!', '?', ',', ';', ':')):
                end = j
                break
            if j < len(words) - 1 and (words[j + 1][1] - words[j][2]) > pause_gap:
                end = j
                paused = True
                break
        if not paused and end > start and end < len(words) - 1:
            last_clean = words[end][0].strip('.,!?;:"\'¡¿').lower()
            if last_clean in KEEP_WITH_NEXT:
                end -= 1
        chunks.append((start, end))
        start = end + 1
    return chunks

_VOWELS = {'a': 'AA', 'e': 'EH', 'i': 'IY', 'o': 'OW', 'u': 'UW', 'y': 'IY'}
_CONS = {
    'b': 'B', 'c': 'K', 'd': 'D', 'f': 'F', 'g': 'G', 'h': 'HH', 'j': 'JH', 'k': 'K', 'l': 'L',
    'm': 'M', 'n': 'N', 'p': 'P', 'q': 'K', 'r': 'R', 's': 'S', 't': 'T', 'v': 'V', 'w': 'W', 'x': 'K S', 'z': 'Z',
}

def grapheme_to_arpabet(word, lang='en'):
    """Language-aware grapheme-to-ARPABET estimator for pocketsphinx unknown words."""
    clean = re.sub(r'[^a-zñ]', '', word.lower())
    if not clean:
        return 'AH'
    lang = normalize_lang_code(lang)
    phones, i = [], 0
    while i < len(clean):
        dig = clean[i:i+2]
        if dig == 'ng': phones.append('NG'); i += 2; continue
        if dig == 'sh': phones.append('SH'); i += 2; continue
        if dig == 'ch': phones.append('CH'); i += 2; continue
        if dig == 'th': phones.append('TH'); i += 2; continue
        if lang == 'tl' and dig in ('ts', 'sy'):
            phones.append('CH' if dig == 'ts' else 'SH'); i += 2; continue
        if lang == 'es' and dig in ('ll', 'rr'):
            phones.append('Y' if dig == 'll' else 'R'); i += 2; continue
        ch = clean[i]
        if ch == 'ñ': phones.extend(['N', 'Y'])
        elif ch in _VOWELS:
            phones.append('EY' if (lang == 'en' and ch == 'a' and i + 1 < len(clean)) else _VOWELS[ch])
        elif ch in _CONS:
            phones.extend(_CONS[ch].split())
        i += 1
    return ' '.join(phones) if phones else 'AH'

def is_16k_mono_16bit_wav(wav_path):
    """Return True only if wav_path is verified 16 kHz, mono, 16-bit PCM WAV with >0 frames."""
    try:
        with wave.open(str(wav_path), 'rb') as wf:
            return (
                wf.getcomptype() == 'NONE'
                and wf.getnchannels() == 1
                and wf.getsampwidth() == 2
                and wf.getframerate() == 16000
                and wf.getnframes() > 0
            )
    except Exception:
        return False

def _bessel_i0(x):
    """Modified Bessel function of the first kind, order 0 (for Kaiser window)."""
    val = 1.0
    term = 1.0
    x_half_sq = (x * 0.5) ** 2
    for k in range(1, 25):
        term *= x_half_sq / (k * k)
        val += term
        if term < 1e-14 * val:
            break
    return val


def _convert_pcm_wav_to_16k_mono_stdlib(src_wav, dst_wav):
    """Pure-stdlib PCM WAV converter: downmixes to mono, resamples to 16 kHz, 16-bit signed PCM."""
    with wave.open(str(src_wav), 'rb') as wf:
        comptype = wf.getcomptype()
        nch = wf.getnchannels()
        sw = wf.getsampwidth()
        sr = wf.getframerate()
        nframes = wf.getnframes()
        if comptype != 'NONE' or nframes <= 0 or nch < 1 or sr <= 0 or sw not in (1, 2, 3, 4):
            raise ValueError(f'Unsupported WAV format for stdlib conversion: comptype={comptype}, ch={nch}, sw={sw}, sr={sr}')
        raw = wf.readframes(nframes)

    if nch == 1 and sw == 2 and sr == 16000:
        with wave.open(str(dst_wav), 'wb') as out:
            out.setnchannels(1)
            out.setsampwidth(2)
            out.setframerate(16000)
            out.writeframes(raw)
        return True

    # Decode frames to mono float samples normalized to [-32768.0, 32767.0]
    mono = []
    frame_bytes = nch * sw
    total_frames = len(raw) // frame_bytes
    for i in range(total_frames):
        base = i * frame_bytes
        acc = 0.0
        for c in range(nch):
            off = base + c * sw
            if sw == 1:
                v = (raw[off] - 128) * 256.0
            elif sw == 2:
                v = float(struct.unpack_from('<h', raw, off)[0])
            elif sw == 3:
                b0, b1, b2 = raw[off], raw[off + 1], raw[off + 2]
                val = b0 | (b1 << 8) | (b2 << 16)
                if val & 0x800000:
                    val -= 0x1000000
                v = val / 256.0
            else:
                v = struct.unpack_from('<i', raw, off)[0] / 65536.0
            acc += v
        mono.append(acc / nch)

    if not mono:
        raise ValueError(f'Audio file has zero decodable frames: {src_wav}')

    # Kaiser-windowed polyphase FIR anti-aliasing resampling to 16000 Hz
    if sr == 16000:
        resampled = mono
    else:
        target_sr = 16000.0
        ratio = sr / target_sr
        out_len = max(1, int(round(len(mono) * target_sr / sr)))
        # Cutoff at 7550 Hz preserves speech passband through 7 kHz (<0.1 dB) and 7.5 kHz (~-4.6 dB)
        # while Kaiser (beta=6.0, m_out=28) attenuates >8.1 kHz aliasing by >65 dB.
        cutoff_hz = 7550.0 if sr > target_sr else 0.45 * sr
        fc_norm = cutoff_hz / float(sr)
        beta = 6.0
        m_out = 28
        n_phases = 512
        half_width = max(12, int(math.ceil(m_out * max(1.0, ratio))))
        inv_i0_beta = 1.0 / _bessel_i0(beta)
        two_pi_fc = 2.0 * math.pi * fc_norm

        offsets = list(range(-half_width, half_width + 1))
        table = []
        for p_idx in range(n_phases + 1):
            frac = p_idx / float(n_phases)
            row = []
            wsum = 0.0
            for d in offsets:
                x = frac - d
                if abs(x) > half_width:
                    c = 0.0
                else:
                    sinc_v = (2.0 * fc_norm) if abs(x) < 1e-12 else (math.sin(two_pi_fc * x) / (math.pi * x))
                    r = x / float(half_width)
                    win_v = _bessel_i0(beta * math.sqrt(max(0.0, 1.0 - r * r))) * inv_i0_beta
                    c = sinc_v * win_v
                row.append(c)
                wsum += c
            inv_w = 1.0 / wsum if abs(wsum) > 1e-12 else 0.0
            table.append([c * inv_w for c in row])

        n_mono = len(mono)
        resampled = [0.0] * out_len
        for i in range(out_len):
            pos = i * ratio
            idx = int(pos)
            p_idx = int(round((pos - idx) * n_phases))
            row = table[p_idx]
            if idx - half_width >= 0 and idx + half_width < n_mono:
                base = idx - half_width
                acc = 0.0
                for j, c in enumerate(row):
                    acc += mono[base + j] * c
                resampled[i] = acc
            else:
                acc = 0.0
                wsum = 0.0
                for j, d in enumerate(offsets):
                    k = idx + d
                    if 0 <= k < n_mono:
                        c = row[j]
                        acc += mono[k] * c
                        wsum += c
                resampled[i] = (acc / wsum) if abs(wsum) > 1e-12 else 0.0

    packed = bytearray(len(resampled) * 2)
    for i, s in enumerate(resampled):
        iv = max(-32768, min(32767, int(round(s))))
        struct.pack_into('<h', packed, i * 2, iv)

    with wave.open(str(dst_wav), 'wb') as out:
        out.setnchannels(1)
        out.setsampwidth(2)
        out.setframerate(16000)
        out.writeframes(bytes(packed))
    return is_16k_mono_16bit_wav(dst_wav)

def normalize_audio_to_16k_mono(src_wav, dst_wav):
    """Validate and normalize audio to verified 16 kHz mono 16-bit PCM WAV.

    Never reports normalized=True unless the resulting file is actually 16 kHz, mono, 16-bit PCM.
    """
    src = Path(src_wav)
    if not src.exists() or not src.is_file() or src.stat().st_size == 0:
        raise FileNotFoundError(f'Audio file missing or empty: {src_wav}')
    ffmpeg = shutil.which('ffmpeg')
    if ffmpeg:
        p = subprocess.run(
            [ffmpeg, '-y', '-i', str(src), '-ac', '1', '-ar', '16000', '-sample_fmt', 's16', '-af', 'loudnorm', str(dst_wav)],
            capture_output=True, text=True,
        )
        if p.returncode == 0 and is_16k_mono_16bit_wav(dst_wav):
            return str(dst_wav), True

    # FFmpeg unavailable or failed: try stdlib PCM WAV conversion
    try:
        with wave.open(str(src), 'rb') as wf:
            if wf.getnframes() <= 0:
                raise ValueError(f'Audio file has zero frames: {src_wav}')
    except wave.Error as exc:
        if not ffmpeg and src.suffix.lower() == '.mp3':
            raise RuntimeError(f'FFmpeg is required to decode MP3 audio "{src_wav}" when FFmpeg is not installed.') from exc
        raise ValueError(f'Invalid or unreadable audio file "{src_wav}": {exc}') from exc

    try:
        if _convert_pcm_wav_to_16k_mono_stdlib(src, dst_wav) and is_16k_mono_16bit_wav(dst_wav):
            return str(dst_wav), True
    except ValueError:
        pass

    # If WAV is valid but unsupported for stdlib conversion, copy original safely with normalized=False
    shutil.copy2(src, dst_wav)
    return str(dst_wav), is_16k_mono_16bit_wav(dst_wav)

def sanitize_word_timestamps(items, max_dur=None):
    """Ensure monotonic, non-overlapping word timestamps in timeline format."""
    out, prev_e = [], 0.0
    for item in items:
        w = str(item.get('w', '')).strip()
        if not w:
            continue
        s = max(prev_e, float(item.get('s', prev_e)))
        e = max(s + 0.01, float(item.get('e', s + 0.05)))
        if max_dur is not None:
            s = min(s, max_dur)
            e = min(max(s + 0.01, e), max_dur + 0.01)
        out.append({'w': w, 's': round(s, 3), 'e': round(e, 3)})
        prev_e = e
    return out

def _norm_tok(s):
    return re.sub(r"[^\w']", '', str(s).lower(), flags=re.UNICODE)

def reconcile_words_with_script(recognized_words, script_text, total_duration=None):
    """Compare recognized ASR words against supplied narration, handling missing/repeated/mismatched words safely."""
    clean_script = strip_scene_markers(script_text)
    script_toks = [t for t in clean_script.split() if t.strip()]
    rec = sanitize_word_timestamps(recognized_words)
    if not script_toks:
        return rec, (1.0 if rec else 0.0)
    if not rec:
        return [], 0.0

    a = [_norm_tok(t) for t in script_toks]
    b = [_norm_tok(x['w']) for x in rec]
    sm = difflib.SequenceMatcher(a=a, b=b, autojunk=False)
    matched_slots = {}
    for blk in sm.get_matching_blocks():
        for k in range(blk.size):
            matched_slots[blk.a + k] = rec[blk.b + k]

    match_ratio = len(matched_slots) / max(1, len(script_toks))
    dur = float(total_duration) if total_duration else float(rec[-1]['e'])
    reconciled = []

    i = 0
    while i < len(script_toks):
        if i in matched_slots:
            m = matched_slots[i]
            reconciled.append({'w': script_toks[i], 's': m['s'], 'e': m['e']})
            i += 1
            continue
        j = i
        while j < len(script_toks) and j not in matched_slots:
            j += 1
        span_start = reconciled[-1]['e'] if reconciled else 0.0
        span_end = matched_slots[j]['s'] if j < len(script_toks) else max(span_start + 0.05 * (j - i), dur)
        if span_end <= span_start:
            span_end = span_start + 0.05 * (j - i)
        step = (span_end - span_start) / max(1, (j - i))
        for k in range(i, j):
            s = span_start + (k - i) * step
            e = s + max(0.01, step)
            reconciled.append({'w': script_toks[k], 's': round(s, 3), 'e': round(e, 3)})
        i = j

    return sanitize_word_timestamps(reconciled, max_dur=total_duration), round(match_ratio, 3)

def fallback_align(text, duration, lang='en'):
    """Language-aware syllable/character-duration fallback (ESTIMATED only, never real speech timestamps)."""
    clean_text = strip_scene_markers(text)
    raw_words = [w for w in clean_text.split() if w.strip()]
    vowel_re = r'[aeiouáéíóú]+'
    weights = []
    for w in raw_words:
        sylls = max(1, len(re.findall(vowel_re, w.lower())))
        base = max(2, len(re.sub(r'[^\w]', '', w))) + sylls
        if w.endswith(('.', '!', '?')):
            base += 2
        weights.append(base)
    tot = max(1, sum(weights))
    out, t = [], 0.0
    for w, wt in zip(raw_words, weights):
        dt = duration * (wt / tot)
        out.append({'w': w, 's': round(t, 3), 'e': round(t + dt, 3)})
        t += dt
    return sanitize_word_timestamps(out)

def align_with_faster_whisper(wav_path, lang='en', model_size=None, device=None, compute_type=None, allow_download=None):
    """Optional multilingual word-level transcription via faster-whisper (preserves spoken language; never translates)."""
    from faster_whisper import WhisperModel
    model_size = model_size or os.environ.get('WHISPER_MODEL', 'small')
    device = device or os.environ.get('WHISPER_DEVICE', 'cpu')
    compute_type = compute_type or os.environ.get('WHISPER_COMPUTE_TYPE', 'int8' if device == 'cpu' else 'float16')
    if allow_download is None:
        allow_download = os.environ.get('WHISPER_ALLOW_DOWNLOAD', '0') == '1'
    local_only = not allow_download
    model = WhisperModel(model_size, device=device, compute_type=compute_type, local_files_only=local_only)
    segments, _info = model.transcribe(
        str(wav_path),
        language=normalize_lang_code(lang),
        task='transcribe',
        word_timestamps=True,
        vad_filter=True,
    )
    words = []
    for seg in segments:
        for w in (getattr(seg, 'words', None) or []):
            tok = (getattr(w, 'word', '') or '').strip()
            if tok:
                words.append({'w': tok, 's': float(w.start), 'e': float(w.end)})
    return sanitize_word_timestamps(words), model_size

def align_with_pocketsphinx(wav_path, text, lang='en'):
    """Lightweight English forced-alignment via pocketsphinx (requires 16 kHz mono 16-bit PCM WAV)."""
    if not is_16k_mono_16bit_wav(wav_path):
        raise ValueError(f'PocketSphinx requires 16 kHz mono 16-bit PCM WAV: {wav_path}')
    from pocketsphinx import Decoder
    with wave.open(str(wav_path), 'rb') as f:
        raw = f.readframes(f.getnframes())
    clean_text = strip_scene_markers(text)
    words = [w.strip('.,…?!¡¿').lower().replace("nvidia's", "nvidias") for w in clean_text.split() if w.strip('.,…?!¡¿')]
    d = Decoder(lm=None, samprate=16000, loglevel='FATAL')
    prons = {'nvidias': 'EH N V IH D IY AH Z', 'ai': 'EY AY'}
    for w in set(words):
        if d.lookup_word(w) is None:
            d.add_word(w, prons.get(w, grapheme_to_arpabet(w, lang=lang)), True)
    d.set_align_text(' '.join(words))
    d.start_utt(); d.process_raw(raw, full_utt=True); d.end_utt()
    d.set_alignment(); d.start_utt(); d.process_raw(raw, full_utt=True); d.end_utt()
    out = []
    for seg in d.get_alignment():
        if seg.name in ('<s>', '</s>', '<sil>'):
            continue
        out.append({'w': seg.name, 's': round(seg.start / 100, 3), 'e': round((seg.start + seg.duration) / 100, 3)})
    return sanitize_word_timestamps(out)

def align_words(wav_path, text, lang='en', backend='auto', model_size=None, device='cpu', compute_type=None, allow_download=None):
    """Normalize audio and align words using configured backend with safe fallback."""
    lang_code = normalize_lang_code(lang)
    backend = (backend or os.environ.get('ALIGN_BACKEND', 'auto')).lower()
    clean_text = strip_scene_markers(text)
    warnings = []
    with tempfile.TemporaryDirectory() as td:
        norm_wav = Path(td) / 'norm_16k.wav'
        used_wav, normalized = normalize_audio_to_16k_mono(wav_path, norm_wav)
        with wave.open(used_wav, 'rb') as f:
            dur = f.getnframes() / float(f.getframerate() or 16000)

        order = (
            ['faster-whisper'] if backend == 'faster-whisper' else
            ['pocketsphinx'] if backend == 'pocketsphinx' else
            [] if backend == 'fallback' else
            (['faster-whisper', 'pocketsphinx'] if lang_code == 'en' else ['faster-whisper'])
        )
        for b in order:
            try:
                if b == 'faster-whisper':
                    raw_out, used_model = align_with_faster_whisper(
                        used_wav, lang=lang_code, model_size=model_size, device=device,
                        compute_type=compute_type, allow_download=allow_download,
                    )
                    if raw_out:
                        reconciled, match_ratio = reconcile_words_with_script(raw_out, clean_text, total_duration=dur)
                        if reconciled and (not clean_text or match_ratio >= 0.25):
                            if clean_text and match_ratio < 0.8:
                                warnings.append(f'faster-whisper transcription partially differed from script (match={match_ratio}); unmatched words were interpolated.')
                            return {
                                'words': reconciled, 'alignment_mode': 'derived_word_timestamps', 'backend': 'faster-whisper',
                                'estimated': False, 'verified_forced_alignment': False,
                                'transcription_match_ratio': match_ratio,
                                'normalized': normalized, 'lang': lang_code,
                                'model': used_model, 'warnings': warnings,
                            }
                        warnings.append(f'faster-whisper transcription differed too much from script (match={match_ratio}); falling back.')
                    else:
                        warnings.append('faster-whisper returned no words; falling back.')
                elif b == 'pocketsphinx':
                    if not normalized:
                        warnings.append('PocketSphinx skipped: audio is not normalized to 16 kHz mono 16-bit PCM.')
                        continue
                    out = align_with_pocketsphinx(used_wav, clean_text, lang=lang_code)
                    if out:
                        return {
                            'words': out, 'alignment_mode': 'aligned', 'backend': 'pocketsphinx',
                            'estimated': False, 'verified_forced_alignment': True,
                            'transcription_match_ratio': 1.0,
                            'normalized': normalized, 'lang': lang_code,
                            'model': 'en-us', 'warnings': warnings,
                        }
                    warnings.append('pocketsphinx returned no words; falling back.')
            except ImportError:
                warnings.append(f'{b} is not installed.')
            except Exception as exc:
                warnings.append(f'{b} failed ({type(exc).__name__}: {exc}).')

    return {
        'words': fallback_align(clean_text, dur, lang=lang_code),
        'alignment_mode': 'estimated_fallback',
        'backend': 'fallback',
        'estimated': True,
        'verified_forced_alignment': False,
        'transcription_match_ratio': 0.0,
        'normalized': normalized,
        'lang': lang_code,
        'model': None,
        'warnings': warnings,
    }

if __name__ == '__main__':
    import argparse
    ap = argparse.ArgumentParser(description='Multilingual voice alignment tool')
    ap.add_argument('wav'); ap.add_argument('text'); ap.add_argument('out')
    ap.add_argument('--lang', default='en')
    ap.add_argument('--backend', default='auto', choices=['auto', 'faster-whisper', 'pocketsphinx', 'fallback'])
    ap.add_argument('--model', default=None)
    ap.add_argument('--device', default='cpu')
    ap.add_argument('--compute-type', default=None)
    ap.add_argument('--allow-download', action='store_true')
    ns = ap.parse_args()

    res = align_words(
        ns.wav, ns.text, lang=ns.lang, backend=ns.backend, model_size=ns.model,
        device=ns.device, compute_type=ns.compute_type, allow_download=ns.allow_download,
    )
    word_tuples = [(x['w'], x['s'], x['e']) for x in res['words']]
    res['chunks'] = chunk_captions(word_tuples)
    Path(ns.out).write_text(json.dumps(res, indent=0, ensure_ascii=False))
    print(len(res['words']), 'chunks:', len(res['chunks']), f"mode={res['alignment_mode']}", f"backend={res['backend']}", f"estimated={res['estimated']}", f"lang={res['lang']}")
