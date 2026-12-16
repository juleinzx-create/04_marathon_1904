#!/usr/bin/env python3
"""VIP Universal v2.5.6.1 Automated Verification & Regression Suite (no full video render)."""
import base64, io, time, json, math, os, py_compile, shutil, struct, subprocess, sys, tempfile, threading, types, urllib.error, urllib.request, wave
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

CODE_DIR = Path(__file__).resolve().parents[3]
KIT_DIR = CODE_DIR.parent
TOOLS_DIR = CODE_DIR / 'src/engine/tools'
sys.path.insert(0, str(TOOLS_DIR))
ENV = {**os.environ, 'PYTHONDONTWRITEBYTECODE': '1', 'PATH': f"{os.path.expanduser('~/.local/node/bin')}:{os.environ.get('PATH', '')}"}
SKIP_STILL = '--no-still' in sys.argv

RESULTS = []  # list of (name, status, detail)


class BlockedError(RuntimeError):
    pass


def run(cmd, cwd=CODE_DIR, extra_env=None):
    e = {**ENV, **(extra_env or {})}
    try:
        p = subprocess.run(cmd, cwd=cwd, env=e, text=True, capture_output=True)
    except FileNotFoundError as exc:
        raise BlockedError(f"Missing executable: {cmd[0]} ({exc})") from exc
    if p.returncode != 0:
        raise RuntimeError(f"Command failed ({' '.join(cmd)}):\n{p.stdout}\n{p.stderr}")
    return p.stdout.strip()


def run_group(name, fn):
    print(f"\n[{name}]")
    try:
        detail = fn() or "OK"
        RESULTS.append((name, "PASS", detail))
        print(f"   PASS: {detail}")
    except BlockedError as exc:
        RESULTS.append((name, "BLOCKED", str(exc)))
        print(f"   BLOCKED: {exc}")
    except Exception as exc:
        RESULTS.append((name, "FAIL", f"{type(exc).__name__}: {exc}"))
        print(f"   FAIL: {type(exc).__name__}: {exc}")


def make_wav_bytes(sr=16000, ch=1, sw=2, frames=16000):
    buf = io.BytesIO()
    with wave.open(buf, 'wb') as wf:
        wf.setnchannels(ch)
        wf.setsampwidth(sw)
        wf.setframerate(sr)
        wf.writeframes(b'\x00' * (frames * ch * sw))
    return buf.getvalue()


def make_tone_wav_bytes(sr=44100, ch=2, dur_sec=0.25, freqs_amps=((1000.0, 0.35), (12000.0, 0.35))):
    frames = int(round(sr * dur_sec))
    buf = io.BytesIO()
    pcm = bytearray(frames * ch * 2)
    for i in range(frames):
        t = i / float(sr)
        val = sum(amp * math.sin(2.0 * math.pi * f * t) for f, amp in freqs_amps)
        iv = max(-32768, min(32767, int(round(val * 32767.0))))
        for c in range(ch):
            struct.pack_into('<h', pcm, (i * ch + c) * 2, iv)
    with wave.open(buf, 'wb') as wf:
        wf.setnchannels(ch)
        wf.setsampwidth(2)
        wf.setframerate(sr)
        wf.writeframes(bytes(pcm))
    return buf.getvalue()


def read_wav_stats_and_tone_amp(wav_path, target_freq_hz):
    with wave.open(str(wav_path), 'rb') as wf:
        sr = wf.getframerate()
        ch = wf.getnchannels()
        sw = wf.getsampwidth()
        n = wf.getnframes()
        raw = wf.readframes(n)
    samples = struct.unpack(f'<{n * ch}h', raw)
    mono = [samples[i] for i in range(0, len(samples), ch)]
    rms = math.sqrt(sum(s * s for s in mono) / max(1, len(mono)))
    peak = max((abs(s) for s in mono), default=0)
    # Goertzel / sinusoidal projection amplitude
    re_sum = 0.0
    im_sum = 0.0
    for i, s in enumerate(mono):
        ang = 2.0 * math.pi * target_freq_hz * (i / float(sr))
        re_sum += s * math.cos(ang)
        im_sum -= s * math.sin(ang)
    amp = (2.0 / max(1, len(mono))) * math.hypot(re_sum, im_sum)
    return {'sr': sr, 'ch': ch, 'sw': sw, 'dur': n / float(sr), 'rms': rms, 'peak': peak, 'tone_amp': amp}


def test_1_python_syntax():
    for py in ['align.py', 'timeline.py', 'sheet.py', 'sbs.py', 'voice_studio.py', 'test_universal.py']:
        py_compile.compile(str(TOOLS_DIR / py), doraise=True)
    return "all 6 Python tools compiled"


def test_2_version_and_ci():
    assert (CODE_DIR / 'src/engine/VERSION').read_text().strip() == 'v2.5.6.1'
    assert (CODE_DIR / 'src/videos/_template/VERSION').read_text().strip() == 'v2.5.6.1'
    assert (CODE_DIR / 'src/videos/_template/ENGINE').read_text().strip() == 'engine v2.5.6.1'
    assert (CODE_DIR / 'src/videos/01_example/VERSION').read_text().strip() == 'v1'
    assert (CODE_DIR / 'src/engine/tools/requirements-align.txt').exists()
    wf = (CODE_DIR / '.github/workflows/render.yml').read_text()
    assert 'npm ci' in wf and 'npm install' not in wf
    assert (CODE_DIR / '.github/workflows/ci.yml').exists()
    assert (CODE_DIR / 'package-lock.json').exists()
    assert (CODE_DIR / '.gitignore').exists() and (KIT_DIR / '.gitignore').exists()
    assert 'voice-studio' in json.loads((CODE_DIR / 'package.json').read_text()).get('scripts', {})
    return "v2.5.6.1 markers synced, 01_example v1 preserved, ci.yml + npm ci + .gitignore verified"


def test_3_audio_norm_and_alignment():
    import align as al
    from align import (
        align_words, chunk_captions, is_16k_mono_16bit_wav, normalize_audio_to_16k_mono,
        reconcile_words_with_script, sanitize_word_timestamps, strip_scene_markers,
    )

    en_words = [('The', 0.0, 0.15), ('bridge', 0.15, 0.4), ('collapsed', 0.85, 1.2), ('at', 1.2, 1.3), ('noon.', 1.3, 1.6)]
    tl_words = [('Ang', 0.0, 0.2), ('tulay', 0.2, 0.5), ('ay', 0.5, 0.65), ('bumagsak', 1.1, 1.5), ('sa', 1.5, 1.65), ('ilog!', 1.65, 2.0)]
    es_words = [('¡El', 0.0, 0.15), ('puente', 0.15, 0.45), ('cayó', 0.9, 1.2), ('en', 1.2, 1.3), ('el', 1.3, 1.45), ('río!', 1.45, 1.8)]
    assert chunk_captions(en_words) == [(0, 1), (2, 4)]
    assert chunk_captions(tl_words) == [(0, 2), (3, 5)]
    assert chunk_captions(es_words) == [(0, 1), (2, 3), (4, 5)]

    disordered = sanitize_word_timestamps([{'w': 'Uno', 's': 0.5, 'e': 0.4}, {'w': 'Dos', 's': 0.3, 'e': 0.8}])
    assert disordered[0]['s'] <= disordered[0]['e'] <= disordered[1]['s'] <= disordered[1]['e']

    assert strip_scene_markers('[intro] Hello world! [camera zoom]') == 'Hello world!'
    assert strip_scene_markers('[scene 1] Magandang araw! [wave]') == 'Magandang araw!'

    with tempfile.TemporaryDirectory() as td:
        td_p = Path(td)
        w16 = td_p / '16k_mono.wav'
        w44 = td_p / '44k_stereo.wav'
        w22 = td_p / '22k_mono.wav'
        bad_p = td_p / 'bad.wav'
        w16.write_bytes(make_wav_bytes(16000, 1, 2, 16000))
        w44.write_bytes(make_wav_bytes(44100, 2, 2, 44100))
        w22.write_bytes(make_wav_bytes(22050, 1, 2, 22050))
        bad_p.write_text('not-a-wav')

        # 3a. FFmpeg available (if present in PATH)
        if shutil.which('ffmpeg'):
            out_ff = td_p / 'out_ff.wav'
            used, norm_ok = normalize_audio_to_16k_mono(str(w44), str(out_ff))
            assert norm_ok is True and is_16k_mono_16bit_wav(used)

        # 3b. FFmpeg unavailable: stdlib conversion for 16k mono, 44.1k stereo, 22.05k mono
        orig_which = shutil.which
        shutil.which = lambda _name: None
        try:
            for src_w in (w16, w44, w22):
                dst_w = td_p / f'stdlib_{src_w.name}'
                used, norm_ok = normalize_audio_to_16k_mono(str(src_w), str(dst_w))
                assert norm_ok is True and is_16k_mono_16bit_wav(used), f"Expected 16k mono 16-bit for {src_w.name}"

            # Non-silent WAV frequency sweep, multi-amplitude, passband/stopband, 22.05k/44.1k/16k & performance benchmark
            sweep_freqs = [1000.0, 4000.0, 6000.0, 6500.0, 7000.0, 7500.0, 7900.0, 8100.0, 8500.0, 9500.0, 12000.0]
            max_atten_db = {1000.0: 0.5, 4000.0: 0.5, 6000.0: 1.0, 6500.0: 1.5, 7000.0: 3.0, 7500.0: 6.0}
            min_reject_db = {8100.0: 50.0, 8500.0: 55.0, 9500.0: 60.0, 12000.0: 65.0}

            for amp in (0.15, 0.70):
                in_amp_pcm = amp * 32767.0
                for idx_f, freq in enumerate(sweep_freqs):
                    src_f = td_p / f'sweep44_{int(amp*100)}_{int(freq)}.wav'
                    dst_f = td_p / f'out44_{int(amp*100)}_{int(freq)}.wav'
                    src_f.write_bytes(make_tone_wav_bytes(44100, 2, 0.25, ((freq, amp),)))
                    _, ok_f = normalize_audio_to_16k_mono(str(src_f), str(dst_f))
                    assert ok_f is True
                    meas_f = freq if freq < 8000.0 else abs(16000.0 - freq)
                    st = read_wav_stats_and_tone_amp(dst_f, meas_f)
                    assert st['sr'] == 16000 and st['ch'] == 1 and st['sw'] == 2
                    assert abs(st['dur'] - 0.25) < 0.01
                    assert st['peak'] <= 32767
                    gain_db = 20.0 * math.log10(max(1e-6, st['tone_amp']) / in_amp_pcm)
                    if freq in max_atten_db:
                        assert st['rms'] > 500 and -gain_db <= max_atten_db[freq], (
                            f"44.1k amp={amp} freq={freq}Hz attenuated {-gain_db:.2f}dB > {max_atten_db[freq]}dB"
                        )
                    if freq in min_reject_db:
                        assert -gain_db >= min_reject_db[freq], (
                            f"44.1k amp={amp} freq={freq}Hz alias rejection {-gain_db:.2f}dB < {min_reject_db[freq]}dB"
                        )

            # 22.05 kHz mono sweep (passband + aliasing above 8 kHz below 11.025 kHz input Nyquist)
            for freq in (1000.0, 6000.0, 7000.0, 7500.0, 8500.0, 9500.0):
                src22 = td_p / f'sweep22_{int(freq)}.wav'
                dst22 = td_p / f'out22_{int(freq)}.wav'
                src22.write_bytes(make_tone_wav_bytes(22050, 1, 0.25, ((freq, 0.35),)))
                _, ok22 = normalize_audio_to_16k_mono(str(src22), str(dst22))
                assert ok22 is True
                meas_f = freq if freq < 8000.0 else abs(16000.0 - freq)
                st22 = read_wav_stats_and_tone_amp(dst22, meas_f)
                assert st22['sr'] == 16000 and st22['ch'] == 1 and abs(st22['dur'] - 0.25) < 0.01 and st22['peak'] <= 32767
                gain_db = 20.0 * math.log10(max(1e-6, st22['tone_amp']) / (0.35 * 32767.0))
                if freq in max_atten_db:
                    assert -gain_db <= max_atten_db[freq], f"22.05k freq={freq}Hz attenuated {-gain_db:.2f}dB"
                if freq in min_reject_db:
                    assert -gain_db >= min_reject_db[freq], f"22.05k freq={freq}Hz alias rejection {-gain_db:.2f}dB"

            # Bit-exact 16 kHz mono 16-bit pass-through
            tone16 = td_p / 'tone_16k_mono.wav'
            out16 = td_p / 'out_tone16.wav'
            tone16.write_bytes(make_tone_wav_bytes(16000, 1, 0.25, ((1000.0, 0.40),)))
            _, ok16 = normalize_audio_to_16k_mono(str(tone16), str(out16))
            assert ok16 is True and out16.read_bytes() == tone16.read_bytes(), "16k mono 16-bit pass-through must be bit-exact"

            # Conversion performance benchmark (5s 44.1 kHz stereo WAV -> 16 kHz mono)
            bench_in = td_p / 'bench_5s.wav'
            bench_out = td_p / 'bench_5s_16k.wav'
            bench_in.write_bytes(make_tone_wav_bytes(44100, 2, 5.0, ((1000.0, 0.35),)))
            t0 = time.perf_counter()
            _, ok_b = normalize_audio_to_16k_mono(str(bench_in), str(bench_out))
            elapsed_b = time.perf_counter() - t0
            assert ok_b is True and elapsed_b < 5.0, f"5s 44.1k stereo stdlib conversion too slow: {elapsed_b:.2f}s"

            # Invalid / missing WAV checks
            for bad_target, exc_t in [(td_p / 'missing.wav', FileNotFoundError), (bad_p, ValueError)]:
                try:
                    align_words(str(bad_target), 'hello', lang='en')
                    raise AssertionError(f'Expected {exc_t.__name__}')
                except exc_t:
                    pass

            # Confirm PocketSphinx is NEVER called with incompatible audio when normalization returns False
            ps_called = []
            orig_norm = al.normalize_audio_to_16k_mono
            orig_ps = al.align_with_pocketsphinx
            al.normalize_audio_to_16k_mono = lambda _s, _d: (str(w44), False)
            al.align_with_pocketsphinx = lambda *_a, **_kw: ps_called.append(True) or []
            try:
                res_ps = align_words(str(w44), 'Hello world', lang='en', backend='pocketsphinx')
                assert not ps_called, "PocketSphinx must never be called with unnormalized 44.1k stereo audio!"
                assert res_ps['alignment_mode'] == 'estimated_fallback' and res_ps['estimated'] is True
                assert any('PocketSphinx skipped' in w for w in res_ps['warnings'])
            finally:
                al.normalize_audio_to_16k_mono = orig_norm
                al.align_with_pocketsphinx = orig_ps
        finally:
            shutil.which = orig_which

        # 3c. Mocked faster-whisper (EN, TL, ES) + mismatch warnings + scene marker guard
        def make_fake_fw(mode='ok'):
            mod = types.ModuleType('faster_whisper')
            class FakeWord:
                def __init__(self, w, s, e): self.word, self.start, self.end = w, s, e
            class FakeSeg:
                def __init__(self, words): self.words = words
            class FakeModel:
                def __init__(self, model_size, device='cpu', compute_type='int8', local_files_only=True):
                    assert device == 'cpu' and local_files_only is True
                    if mode == 'fail':
                        raise RuntimeError('Simulated model load failure')
                def transcribe(self, path, language='en', task='transcribe', word_timestamps=True, vad_filter=True):
                    assert task == 'transcribe' and word_timestamps is True
                    if mode == 'partial':
                        return [FakeSeg([FakeWord('The', 0.0, 0.2), FakeWord('noon.', 0.8, 1.0)])], None
                    sample = {'tl': tl_words, 'es': es_words, 'en': en_words}[language]
                    return [FakeSeg([FakeWord(w, s, e) for w, s, e in sample])], None
            mod.WhisperModel = FakeModel
            return mod

        sys.modules['faster_whisper'] = make_fake_fw('ok')
        try:
            for lang, txt, exp_first in [('tl', 'Ang tulay ay bumagsak sa ilog!', 'Ang'), ('es', '¡El puente cayó en el río!', '¡El'), ('en', 'The bridge collapsed at noon.', 'The')]:
                r_fw = align_words(str(w16), txt, lang=lang, backend='faster-whisper', model_size='small', device='cpu')
                assert r_fw['alignment_mode'] == 'derived_word_timestamps'
                assert r_fw['verified_forced_alignment'] is False
                assert r_fw['backend'] == 'faster-whisper' and r_fw['estimated'] is False
                assert r_fw['lang'] == lang and r_fw['words'][0]['w'] == exp_first
        finally:
            sys.modules.pop('faster_whisper', None)

        # Partial mismatch -> warning preserved, missing words interpolated, scene markers do not shift blindly
        sys.modules['faster_whisper'] = make_fake_fw('partial')
        try:
            r_part = align_words(str(w16), '[intro] The bridge collapsed at [wave] noon.', lang='en', backend='faster-whisper')
            assert r_part['alignment_mode'] == 'derived_word_timestamps' and r_part['verified_forced_alignment'] is False
            assert any('partially differed' in w for w in r_part['warnings'])
            assert [x['w'] for x in r_part['words']] == ['The', 'bridge', 'collapsed', 'at', 'noon.']
            wj_p, scr_p, tl_p = td_p / 'w.json', td_p / 's.txt', td_p / 'tl.ts'
            r_part['chunks'] = chunk_captions([(x['w'], x['s'], x['e']) for x in r_part['words']])
            wj_p.write_text(json.dumps(r_part, ensure_ascii=False))
            scr_p.write_text('[intro] Different completely unmatched script [wave] words here')
            run([sys.executable, str(TOOLS_DIR / 'timeline.py'), str(scr_p), str(wj_p), str(w16), str(tl_p)])
            assert 'proportional scene markers' in tl_p.read_text()
        finally:
            sys.modules.pop('faster_whisper', None)

    return "[MOCKED] faster-whisper EN/TL/ES + [REAL] stdlib 16k mono WAV conversion (16k/44.1k/22.05k), PocketSphinx guard & timeline mismatch guard"


def test_4_typescript():
    if not (CODE_DIR / 'node_modules').exists():
        raise BlockedError("node_modules not present in code/")
    run(['npx', 'tsc', '-p', 'src/videos/01_example/tsconfig.json', '--noEmit'])
    run(['npx', 'tsc', '-p', 'src/videos/_template/tsconfig.json', '--noEmit'])
    return "0 TypeScript errors (01_example & _template, including voiceAt?: number)"


def test_5_animation_engine():
    if not (CODE_DIR / 'node_modules').exists():
        raise BlockedError("node_modules not present in code/")
    tmp_ts = CODE_DIR / '_tmp_v255_verify.ts'
    tmp_ts.write_text(f"""
import fs from 'node:fs';
import * as THREE from 'three';
import {{ENV_PRESETS, propSolidOf, type EnvPresetName}} from './src/engine/kits/universal/modular';
import {{LOOKS, SHAPES}} from './src/engine/chars/charparts';
import {{held3DWorldPos}} from './src/engine/chars/rig';
import {{solidsAt}} from './src/videos/_template/solids';
import {{lampsAt, lightingAt}} from './src/videos/_template/set';
import {{stage}} from './src/videos/_template/stage';
import {{ASPECT}} from './src/engine/camera/camera';

const dClosed = propSolidOf('door', [0, 0, 0], 'd', 0, 0);
const dOpen = propSolidOf('door', [0, 0, 0], 'd', 0, 1);
if (Math.abs(dClosed[0] - (-0.525)) > 0.01 || Math.abs(dOpen[0] - (-0.625)) > 0.01 || Math.abs(dOpen[4] - (-1.05)) > 0.01) throw new Error('Door hinge bounds wrong');

const st30 = stage(30), st100 = stage(100);
if (!st30.people[0].held3D || st100.people[0].held3D) throw new Error('held3D attach/detach failed');
const cam = new THREE.Vector3(0, 1.5, 5);
if (!held3DWorldPos(st30.people[0], 30, cam)) throw new Error('held3DWorldPos failed');

const presets = Object.keys(ENV_PRESETS) as EnvPresetName[];
if (presets.length !== 9) throw new Error('Expected 9 presets');
if (!solidsAt(0).some((b) => b[6] === 'modern-roof') || solidsAt(80).some((b) => b[6] === 'modern-roof')) throw new Error('Location solids sync failed');
if (lampsAt(0).length === 0 || lampsAt(80).length !== 0 || !lightingAt(0).indoor || lightingAt(80).indoor) throw new Error('Lighting sync failed');

const charsJson = JSON.parse(fs.readFileSync('{KIT_DIR}/library/characters/characters.json', 'utf8'));
if (Object.keys(LOOKS).length !== 28 || Object.keys(SHAPES).length !== 28 || charsJson.length !== 28) throw new Error('Char count != 28');
console.log(JSON.stringify({{presets: presets.length, chars: 28, aspect: +ASPECT.toFixed(4)}}));
""", encoding='utf-8')
    try:
        out = run(['npx', 'tsx', '--tsconfig', 'src/videos/_template/tsconfig.json', str(tmp_ts.name)])
        data = json.loads(out)
        assert data['presets'] == 9 and data['chars'] == 28
        for comp, exp in [('Video', 0.5625), ('VideoWide', 1.7778), ('VideoSquare', 1.0)]:
            a_out = run(['npx', 'tsx', '--tsconfig', 'src/videos/_template/tsconfig.json', str(tmp_ts.name)], extra_env={'REMOTION_COMP': comp})
            assert abs(json.loads(a_out)['aspect'] - exp) < 0.001
        return f"presets={data['presets']}, chars={data['chars']}, door hinge/held3D/pickup/putdown/location/lighting/aspect verified"
    finally:
        if tmp_ts.exists():
            tmp_ts.unlink()


def test_6_gates():
    if not (CODE_DIR / 'node_modules').exists():
        raise BlockedError("node_modules not present in code/")
    g1 = run(['npx', 'tsx', '--tsconfig', 'src/videos/01_example/tsconfig.json', 'src/engine/check/gates.ts'])
    g2 = run(['npx', 'tsx', '--tsconfig', 'src/videos/_template/tsconfig.json', 'src/engine/check/gates.ts'])
    return f"01_example ({g1.splitlines()[-1]}) & _template ({g2.splitlines()[-1]})"


def test_7_remotion_still():
    if SKIP_STILL:
        return None  # handled specially as NOT TESTED
    if not (CODE_DIR / 'node_modules').exists():
        raise BlockedError("node_modules not present in code/")
    with tempfile.TemporaryDirectory() as td:
        still_p = Path(td) / 'still.png'
        run(['npx', 'remotion', 'still', 'src/index.ts', 'Preview', str(still_p), '--frame=30'])
        assert still_p.exists() and still_p.stat().st_size > 1000
        return f"still rendered ({still_p.stat().st_size} bytes)"


def test_8_actual_elevenlabs_client_http_mock():
    import voice_studio as vs

    wav_b = make_wav_bytes(22050, 1, 2, 22050)
    b64_wav = base64.b64encode(wav_b).decode('ascii')
    seen_requests = []
    mode = {'state': 'ok_alignment'}

    class FakeElevenLabsHandler(BaseHTTPRequestHandler):
        def log_message(self, *_args): pass
        def do_POST(self):
            ln = int(self.headers.get('Content-Length', '0') or 0)
            body = json.loads(self.rfile.read(ln).decode('utf-8')) if ln > 0 else {}
            seen_requests.append({'path': self.path, 'api_key': self.headers.get('xi-api-key'), 'body': body})
            st = mode['state']
            if st == 'err_401':
                self.send_response(401); self.end_headers(); self.wfile.write(b'{"detail":"invalid_api_key"}'); return
            if st == 'err_402':
                self.send_response(402); self.end_headers(); self.wfile.write(b'{"detail":"insufficient credits"}'); return
            if st == 'ts_500_then_ok' and '/with-timestamps' in self.path:
                self.send_response(500); self.end_headers(); self.wfile.write(b'{"detail":"server error"}'); return
            if '/with-timestamps' in self.path:
                if st == 'ok_alignment':
                    payload = {
                        'audio_base64': b64_wav,
                        'alignment': {
                            'characters': list('Hi, world!'),
                            'character_start_times_seconds': [0.0, 0.1, 0.2, 0.25, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8],
                            'character_end_times_seconds': [0.1, 0.2, 0.25, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9],
                        },
                    }
                elif st == 'ok_normalized_alignment':
                    payload = {
                        'audio_base64': b64_wav,
                        'normalized_alignment': {
                            'characters': list('Kamusta!'),
                            'character_start_times_seconds': [0.0, 0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7],
                            'character_end_times_seconds': [0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8],
                        },
                    }
                else:  # missing_alignment
                    payload = {'audio_base64': b64_wav}
                out = json.dumps(payload).encode('utf-8')
                self.send_response(200); self.send_header('Content-Type', 'application/json'); self.end_headers(); self.wfile.write(out)
                return
            self.send_response(200); self.send_header('Content-Type', 'audio/mpeg'); self.end_headers(); self.wfile.write(wav_b)

    srv = ThreadingHTTPServer(('127.0.0.1', 0), FakeElevenLabsHandler)
    port = srv.server_address[1]
    th = threading.Thread(target=srv.serve_forever, daemon=True)
    th.start()
    try:
        client = vs.ElevenLabsClient(api_key='sk_mock_key_999', base_url=f'http://127.0.0.1:{port}')

        # 8a. /with-timestamps + alignment parsing + marker stripping
        res1 = client.generate_speech_with_timestamps(
            voice_id='voice_abc',
            text='[intro] Hi, [camera zoom] world!',
            model_id='eleven_multilingual_v2',
            stability=0.6,
            similarity_boost=0.8,
            speed=1.1,
            output_format='mp3_44100_128',
        )
        req1 = seen_requests[-1]
        assert req1['path'].startswith('/text-to-speech/voice_abc/with-timestamps')
        assert req1['api_key'] == 'sk_mock_key_999'
        assert req1['body']['text'] == 'Hi, world!'
        assert req1['body']['voice_settings'] == {'stability': 0.6, 'similarity_boost': 0.8, 'speed': 1.1}
        assert res1['audio_bytes'] == wav_b
        assert res1['alignment_source'] == 'elevenlabs_character_alignment'
        assert res1['word_timing_source'] == 'derived_word_timestamps'
        assert [w['w'] for w in res1['words']] == ['Hi,', 'world!']

        # 8b. normalized_alignment fallback parsing
        mode['state'] = 'ok_normalized_alignment'
        res2 = client.generate_speech_with_timestamps(voice_id='voice_abc', text='Kamusta!')
        assert [w['w'] for w in res2['words']] == ['Kamusta!']

        # 8c. Missing alignment -> estimated_fallback
        mode['state'] = 'missing_alignment'
        res3 = vs.generate_tts_with_fallback(client, voice_id='voice_abc', text='Kamusta!')
        assert res3['alignment_source'] == 'estimated_fallback' and res3['word_timing_source'] == 'estimated_fallback'

        # 8d. Timestamp 500 -> automatic fallback to ordinary /text-to-speech/{voice_id}
        mode['state'] = 'ts_500_then_ok'
        res4 = vs.generate_tts_with_fallback(client, voice_id='voice_abc', text='[intro] Fallback test.')
        assert res4['alignment_source'] == 'estimated_fallback'
        assert seen_requests[-1]['path'].startswith('/text-to-speech/voice_abc?')

        # 8e. API errors (401, 402)
        for st, code in [('err_401', 401), ('err_402', 402)]:
            mode['state'] = st
            try:
                client.generate_speech_with_timestamps(voice_id='voice_abc', text='Hi')
                raise AssertionError(f'Expected {code}')
            except vs.ElevenLabsError as exc:
                assert exc.status_code == code
    finally:
        srv.shutdown(); srv.server_close()

    return "[MOCKED HTTP] actual ElevenLabsClient /with-timestamps, headers, payload, alignment/normalized_alignment, fallback & 401/402 errors"


def test_9_transactional_rollback_and_studio_security():
    import voice_studio as vs

    with tempfile.TemporaryDirectory() as td:
        td_p = Path(td)
        old_cfg = os.environ.get('RICKS_CLIPS_VOICE_CONFIG')
        old_prev = os.environ.get('RICKS_CLIPS_VOICE_PREVIEW_DIR')
        os.environ['RICKS_CLIPS_VOICE_CONFIG'] = str(td_p / 'el.json')
        os.environ['RICKS_CLIPS_VOICE_PREVIEW_DIR'] = str(td_p / 'prev')

        wav_old = make_wav_bytes(22050, 1, 2, 11025)
        wav_new = make_wav_bytes(22050, 1, 2, 22050)
        new_wav_p = td_p / 'new_voice.wav'
        new_wav_p.write_bytes(wav_new)

        tmp_story = '_smoke_v255_tx'
        story_dir = CODE_DIR / 'src/videos' / tmp_story
        pub_dir = CODE_DIR / 'public' / tmp_story
        shutil.copytree(CODE_DIR / 'src/videos/_template', story_dir)
        pub_dir.mkdir(parents=True, exist_ok=True)
        try:
            old_voice = pub_dir / 'voice.wav'
            old_voice.write_bytes(wav_old)
            old_tl_bytes = (story_dir / 'timeline.ts').read_bytes()
            old_set_bytes = (story_dir / 'set.tsx').read_bytes()

            # 9a. Force update_set_audio to fail -> must roll back voice.wav, timeline.ts, and set.tsx!
            orig_update = vs.update_set_audio
            def boom(*_a, **_kw):
                raise RuntimeError("Simulated set.tsx write failure")
            vs.update_set_audio = boom
            try:
                try:
                    vs.apply_audio_to_story(new_wav_p, tmp_story, '[intro] Rollback test.', lang='en', offset_sec=1.2)
                    raise AssertionError("Expected simulated failure")
                except RuntimeError as exc:
                    assert "Simulated set.tsx" in str(exc)
            finally:
                vs.update_set_audio = orig_update

            assert old_voice.read_bytes() == wav_old, "voice.wav was not rolled back!"
            assert (story_dir / 'timeline.ts').read_bytes() == old_tl_bytes, "timeline.ts was not rolled back!"
            assert (story_dir / 'set.tsx').read_bytes() == old_set_bytes, "set.tsx was not rolled back!"

            # 9b. Successful commit + voiceAt offset
            res = vs.apply_audio_to_story(new_wav_p, tmp_story, '[intro] Success test.', lang='tl', offset_sec=0.75)
            assert res['voice_at'] == 0.75 and old_voice.read_bytes() == wav_new
            assert 'voiceAt: 0.75' in (story_dir / 'set.tsx').read_text(encoding='utf-8')
            assert 'VOICE_OFFSET = 0.750' in (story_dir / 'timeline.ts').read_text(encoding='utf-8')

            # 9c. Path traversal & security checks
            for bad_s in ('../01_example', 'a/b', 'missing_story'):
                try:
                    vs.validate_story_id(bad_s)
                    raise AssertionError(f"Expected rejection for {bad_s}")
                except (ValueError, FileNotFoundError):
                    pass
            assert vs.is_allowed_host_and_origin('127.0.0.1:4173', 'http://127.0.0.1:4173') is True
            assert vs.is_allowed_host_and_origin('evil.com', None) is False
            assert vs.is_allowed_host_and_origin('127.0.0.1:4173', 'https://evil.com') is False

            # 9d. Live local HTTP handler token & query-param security tests
            tok = 'test_studio_secret_token_abc123'
            class MockStudioClient:
                def list_voices(self): return [{'voice_id': 'v1', 'name': 'TestVoice', 'category': 'premade'}]
                def list_models(self): return [{'model_id': 'eleven_multilingual_v2', 'name': 'Multilingual v2'}]
                def get_usage(self): return {'character_count': 10, 'character_limit': 1000, 'tier': 'free'}
            aud_id, _, _ = vs.save_preview_audio(wav_new, ext='wav')
            srv = ThreadingHTTPServer(('127.0.0.1', 0), vs.make_handler(client_factory=MockStudioClient, session_token=tok))
            port = srv.server_address[1]
            th = threading.Thread(target=srv.serve_forever, daemon=True)
            th.start()
            try:
                def http_req(path, method='GET', headers=None, body_obj=None):
                    data = json.dumps(body_obj).encode('utf-8') if body_obj is not None else None
                    hdrs = {'Host': f'127.0.0.1:{port}', **(headers or {})}
                    if data is not None:
                        hdrs.setdefault('Content-Type', 'application/json')
                    req = urllib.request.Request(f'http://127.0.0.1:{port}{path}', data=data, headers=hdrs, method=method)
                    try:
                        with urllib.request.urlopen(req, timeout=5) as resp:
                            return resp.status, resp.read().decode('utf-8', errors='replace')
                    except urllib.error.HTTPError as exc:
                        return exc.code, exc.read().decode('utf-8')

                for bad_hdrs in [{}, {'X-Studio-Token': ''}, {'X-Studio-Token': 'wrong_token'}]:
                    code, err_txt = http_req('/api/config', method='POST', headers=bad_hdrs, body_obj={'api_key': 'sk_test_1'})
                    assert code == 403, f"Expected 403 for {bad_hdrs}, got {code}"
                    assert tok not in err_txt and 'sk_test_1' not in err_txt

                for qpath in [f'/api/config?token={tok}', f'/api/config?studio_token={tok}', f'/api/config?X-Studio-Token={tok}']:
                    code, err_txt = http_req(qpath, method='POST', headers={'X-Studio-Token': tok}, body_obj={'api_key': 'sk_test_1'})
                    assert code == 403, f"Expected 403 for query param token {qpath}, got {code}"
                    assert tok not in err_txt

                code_get_q, _ = http_req(f'/api/config?token={tok}', method='GET')
                assert code_get_q == 403

                code_evil, _ = http_req('/api/config', method='POST', headers={'X-Studio-Token': tok, 'Origin': 'https://evil.com'}, body_obj={'api_key': 'sk_test_1'})
                assert code_evil == 403

                code_ok, ok_txt = http_req('/api/config', method='POST', headers={'X-Studio-Token': tok}, body_obj={'api_key': 'sk_test_saved_99'})
                assert code_ok == 200 and json.loads(ok_txt)['configured'] is True
                assert 'sk_test_saved_99' not in ok_txt and tok not in ok_txt

                code_del_bad, _ = http_req('/api/config', method='DELETE', headers={'X-Studio-Token': 'wrong'})
                assert code_del_bad == 403
                # Root UI page GET / is deliberately public on localhost
                code_root, root_html = http_req('/', method='GET')
                assert code_root == 200 and 'AI Voice Studio' in root_html

                # Every GET /api/* endpoint must require valid X-Studio-Token (missing/empty/wrong -> 403, valid -> 200)
                for get_ep in ['/api/config', '/api/stories', '/api/voices', '/api/models', '/api/usage', f'/api/audio/{aud_id}']:
                    for bad_hdrs in [{}, {'X-Studio-Token': ''}, {'X-Studio-Token': 'wrong_token'}]:
                        c_bad, err_b = http_req(get_ep, method='GET', headers=bad_hdrs)
                        assert c_bad == 403, f"Expected 403 on GET {get_ep} with {bad_hdrs}, got {c_bad}"
                        assert tok not in err_b
                    c_qp, _ = http_req(f'{get_ep}?token={tok}', method='GET', headers={'X-Studio-Token': tok})
                    assert c_qp == 403, f"Expected 403 on GET {get_ep}?token=..."
                    c_ok, _ = http_req(get_ep, method='GET', headers={'X-Studio-Token': tok})
                    assert c_ok == 200, f"Expected 200 on GET {get_ep} with valid token, got {c_ok}"

                code_del_ok, del_txt = http_req('/api/config', method='DELETE', headers={'X-Studio-Token': tok})
                assert code_del_ok == 200 and json.loads(del_txt)['configured'] is False
            finally:
                srv.shutdown(); srv.server_close()
        finally:
            shutil.rmtree(story_dir, ignore_errors=True)
            shutil.rmtree(pub_dir, ignore_errors=True)
            if old_cfg is None: os.environ.pop('RICKS_CLIPS_VOICE_CONFIG', None)
            else: os.environ['RICKS_CLIPS_VOICE_CONFIG'] = old_cfg
            if old_prev is None: os.environ.pop('RICKS_CLIPS_VOICE_PREVIEW_DIR', None)
            else: os.environ['RICKS_CLIPS_VOICE_PREVIEW_DIR'] = old_prev

    return "[REAL] transactional rollback, voiceAt offset, path traversal, Host/Origin, X-Studio-Token & query-param rejection"


run_group("1. Python Syntax Checks", test_1_python_syntax)
run_group("2. Version Markers & CI Checks", test_2_version_and_ci)
run_group("3. Audio Normalization & Multilingual Alignment", test_3_audio_norm_and_alignment)
run_group("4. TypeScript Compilation", test_4_typescript)
run_group("5. Engine 3D, Door Hinge, Held3D, Presets & Camera", test_5_animation_engine)
run_group("6. Story Gates Checks", test_6_gates)
if SKIP_STILL:
    print("\n[7. Remotion Still Frame]")
    print("   NOT TESTED: skipped via --no-still")
    RESULTS.append(("7. Remotion Still Frame", "NOT TESTED", "skipped via --no-still"))
else:
    run_group("7. Remotion Still Frame", test_7_remotion_still)
run_group("8. ElevenLabsClient HTTP-Mocked Tests", test_8_actual_elevenlabs_client_http_mock)
run_group("9. Transactional Rollback & Studio Security", test_9_transactional_rollback_and_studio_security)

print("\n=== TEST SUMMARY ===")
counts = {"PASS": 0, "FAIL": 0, "BLOCKED": 0, "NOT TESTED": 0}
for name, status, detail in RESULTS:
    counts[status] = counts.get(status, 0) + 1
    print(f"- {name}: {status} ({detail})")

print(f"\nTOTALS: PASS={counts['PASS']} FAIL={counts['FAIL']} BLOCKED={counts['BLOCKED']} NOT_TESTED={counts['NOT TESTED']}")
if counts["FAIL"] > 0 or counts["BLOCKED"] > 0:
    sys.exit(1)
if counts["NOT TESTED"] > 0:
    print("COMPLETED WITH NOT TESTED GROUPS (not all groups executed).")
else:
    print("ALL v2.5.6.1 TEST GROUPS PASSED.")
