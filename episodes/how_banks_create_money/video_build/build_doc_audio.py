"""
How Banks Actually Create Money — Documentary Audio Engine
Synthesizes International English neural narration (edge-tts en-US-AndrewNeural),
original 92 BPM D-minor cinematic ambient documentary score, and shot-synced SFX,
mastered to -14 LUFS / -1 dBTP with exact word-timed subtitle JSON.
"""
import asyncio
import json
import math
import subprocess
import wave
from pathlib import Path

import edge_tts
import imageio_ffmpeg
import numpy as np

BUILD_DIR = Path(__file__).resolve().parent
AUDIO_DIR = BUILD_DIR / "audio"
AUDIO_DIR.mkdir(parents=True, exist_ok=True)
FFMPEG = imageio_ffmpeg.get_ffmpeg_exe()
SR = 48000
FPS = 24
VOICE_ID = "en-US-AndrewNeural"

SCENES = [
    {
        "id": "s1_hook",
        "act": 1,
        "pause_after_s": 1.6,
        "tts_text": (
            "You probably think banks take someone else's savings, and hand them to you. "
            "But open most vaults today, and almost none of that money is actually there."
        ),
        "chunks": [
            "You probably think banks take someone else’s savings…",
            "and hand them to you.",
            "But open most vaults today…",
            "and *almost none* of that money is actually there.",
        ],
    },
    {
        "id": "s2_problem",
        "act": 2,
        "pause_after_s": 1.5,
        "tts_text": (
            "Meet Arjun. He's finally buying his first flat in London. "
            "When his bank approves a two-hundred-and-fifty-thousand-pound mortgage, "
            "no armored van unloads piles of cash from a basement. "
            "Nobody's savings account drops by a single penny. "
            "So where did that money actually come from?"
        ),
        "chunks": [
            "Meet *Arjun*. He’s finally buying his first flat in London.",
            "When his bank approves a *£250,000* mortgage,",
            "no armored van unloads piles of cash from a basement.",
            "Nobody’s savings account drops by a single penny.",
            "So where did that money *actually* come from?",
        ],
    },
    {
        "id": "s3_mechanism",
        "act": 3,
        "pause_after_s": 1.6,
        "tts_text": (
            "Here's the part most textbooks leave out. "
            "Banks don't wait for deposits to make loans. "
            "Loans create deposits. "
            "The instant Elena taps approve, the bank writes two matching entries on its balance sheet: "
            "an asset, Arjun's promise to repay, and a brand-new digital deposit inside his account. "
            "New money, created on the spot."
        ),
        "chunks": [
            "Here’s the part most textbooks leave out.",
            "Banks don’t wait for deposits to make loans.",
            "*Loans create deposits.*",
            "The instant Elena taps approve, the bank writes *two* matching entries:",
            "an asset — Arjun’s promise to repay —",
            "and a brand-new *digital deposit* inside his account.",
            "New money, created on the spot.",
        ],
    },
    {
        "id": "s4_hidden",
        "act": 4,
        "pause_after_s": 1.6,
        "tts_text": (
            "In the UK, the Bank of England confirms that roughly ninety-seven percent "
            "of money held by the public exists only as these digital bank deposits. "
            "Printed notes and coins? Just three percent. "
            "Even stranger, when Arjun repays his mortgage each month, "
            "that principal doesn't return to a vault. It's quietly erased. "
            "Lending creates money. Repayment destroys it."
        ),
        "chunks": [
            "In the UK, the Bank of England confirms roughly *97%* of public money",
            "exists only as digital bank deposits.",
            "Printed notes and coins? Just *3%*.",
            "Even stranger — when Arjun repays his mortgage each month,",
            "that principal doesn’t return to a vault.",
            "It’s quietly *erased*.",
            "Lending creates money. *Repayment destroys it.*",
        ],
    },
    {
        "id": "s5_realworld",
        "act": 5,
        "pause_after_s": 1.6,
        "tts_text": (
            "From Mumbai to London, this powers the real economy. "
            "When Vikram takes a bank loan to expand his bakery, "
            "that freshly created credit pays ovens, staff, and suppliers. "
            "So why don't banks create infinite money? "
            "Capital rules, credit risk, and central banks, "
            "like India's RBI holding a three percent cash reserve ratio, "
            "and setting interest rates to cool demand."
        ),
        "chunks": [
            "From *Mumbai* to *London*, this powers the real economy.",
            "When Vikram takes a loan to expand his bakery,",
            "that credit pays ovens, staff, and suppliers.",
            "So why don’t banks create infinite money?",
            "Capital rules, credit risk, and central banks —",
            "like India’s RBI holding a *3% cash reserve ratio*,",
            "and setting interest rates to cool demand.",
        ],
    },
    {
        "id": "s6_conclusion",
        "act": 6,
        "pause_after_s": 5.2,
        "tts_text": (
            "Modern money isn't metal locked behind steel. "
            "It's a promise recorded in light and ledgers. "
            "Created when we borrow, kept alive by trust, "
            "and vanished the moment we repay."
        ),
        "chunks": [
            "Modern money isn’t metal locked behind steel.",
            "It’s a promise recorded in light and ledgers —",
            "created when we *borrow*… kept alive by *trust*…",
            "and vanished the moment we *repay*.",
        ],
    },
]


def midi_to_hz(m: float) -> float:
    return 440.0 * (2.0 ** ((m - 69.0) / 12.0))


def envelope(n: int, atk_s: float, rel_s: float) -> np.ndarray:
    e = np.ones(n, dtype=np.float32)
    a = max(1, min(n, int(atk_s * SR)))
    r = max(1, min(n, int(rel_s * SR)))
    e[:a] = np.linspace(0.0, 1.0, a, dtype=np.float32)
    e[-r:] = np.linspace(1.0, 0.0, r, dtype=np.float32)
    return e


def lowpass_fft(x: np.ndarray, cutoff_hz: float) -> np.ndarray:
    n = len(x)
    f = np.fft.rfftfreq(n, 1.0 / SR)
    h = 1.0 / np.sqrt(1.0 + (f / cutoff_hz) ** 4)
    return np.fft.irfft(np.fft.rfft(x) * h, n=n).astype(np.float32)


def bandpass_fft(x: np.ndarray, f_lo: float, f_hi: float) -> np.ndarray:
    n = len(x)
    f = np.fft.rfftfreq(n, 1.0 / SR)
    hp = 1.0 - 1.0 / np.sqrt(1.0 + (np.maximum(f, 1.0) / f_lo) ** 4)
    lp = 1.0 / np.sqrt(1.0 + (f / f_hi) ** 4)
    return np.fft.irfft(np.fft.rfft(x) * hp * lp, n=n).astype(np.float32)


def save_wav(path: Path, stereo: np.ndarray) -> None:
    arr = np.clip(np.nan_to_num(stereo, nan=0.0, posinf=0.0, neginf=0.0), -1.0, 1.0)
    pcm = (arr * 32767.0).astype(np.int16)
    with wave.open(str(path), "wb") as wf:
        wf.setnchannels(2)
        wf.setsampwidth(2)
        wf.setframerate(SR)
        wf.writeframes(pcm.tobytes())


def load_wav(path: Path) -> np.ndarray:
    with wave.open(str(path), "rb") as wf:
        ch = wf.getnchannels()
        raw = wf.readframes(wf.getnframes())
    data = np.frombuffer(raw, dtype=np.int16).astype(np.float32) / 32768.0
    if ch == 1:
        return np.stack([data, data], axis=1)
    return data.reshape(-1, ch)[:, :2]


def overlay(dst: np.ndarray, clip: np.ndarray, t_s: float, gain: float = 1.0) -> None:
    s0 = int(max(0.0, t_s) * SR)
    if s0 >= len(dst):
        return
    if clip.ndim == 1:
        clip = np.stack([clip, clip], axis=1)
    s1 = min(len(dst), s0 + len(clip))
    dst[s0:s1] += clip[:s1 - s0] * gain


# ── Cinematic Documentary SFX Generators ────────────────────────────────────
def sfx_vault_open(dur: float = 2.6) -> np.ndarray:
    n = int(dur * SR)
    t = np.arange(n, dtype=np.float32) / SR
    rng = np.random.default_rng(1)
    # Metallic hydraulic hiss + deep heavy steel groan
    hiss = bandpass_fft(rng.standard_normal(n).astype(np.float32), 600, 3600)
    hiss *= np.exp(-t * 1.4) * np.minimum(1.0, t / 0.12) * 0.28
    freq = 92.0 - 38.0 * (t / dur)
    rumble = (np.sin(2 * np.pi * np.cumsum(freq) / SR) + 0.4 * np.sin(2 * np.pi * 48 * t))
    rumble *= envelope(n, 0.15, 0.9) * 0.45
    # Crisp initial bolt unlatch click
    bolt_n = int(0.18 * SR)
    tb = np.arange(bolt_n, dtype=np.float32) / SR
    bolt = np.sin(2 * np.pi * (210 * np.exp(-tb * 14) + 70) * tb) * np.exp(-tb * 22) * 0.6
    out = hiss + rumble
    out[:bolt_n] += bolt
    return np.stack([out, np.roll(out, 14)], axis=1)


def sfx_sub_impact(dur: float = 1.6, f_hi: float = 110.0, f_lo: float = 34.0) -> np.ndarray:
    n = int(dur * SR)
    t = np.arange(n, dtype=np.float32) / SR
    f = f_lo + (f_hi - f_lo) * np.exp(-t * 7.0)
    sig = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 2.4) * np.minimum(1.0, t / 0.008)
    rng = np.random.default_rng(2)
    air = lowpass_fft(rng.standard_normal(n).astype(np.float32), 900) * np.exp(-t * 5.0) * 0.16
    s = (sig * 0.8 + air).astype(np.float32)
    return np.stack([s, s], axis=1)


def sfx_glass_chime(dur: float = 1.5, base_hz: float = 587.33) -> np.ndarray:
    n = int(dur * SR)
    t = np.arange(n, dtype=np.float32) / SR
    # D5 + A5 + E6 shimmering crystal glass resonance
    partials = [(1.0, 0.55, 2.5), (1.498, 0.30, 3.1), (2.25, 0.18, 4.2), (3.0, 0.10, 5.5)]
    l = np.zeros(n, dtype=np.float32)
    r = np.zeros(n, dtype=np.float32)
    for mult, amp, dec in partials:
        env = np.exp(-t * dec) * np.minimum(1.0, t / 0.012)
        l += np.sin(2 * np.pi * base_hz * mult * t) * env * amp
        r += np.sin(2 * np.pi * base_hz * mult * 1.002 * t + 0.4) * env * amp
    return np.stack([l, r], axis=1)


def sfx_soft_whoosh(dur: float = 0.75, f_lo: float = 180.0, f_hi: float = 1200.0) -> np.ndarray:
    n = int(dur * SR)
    rng = np.random.default_rng(3)
    noise = rng.standard_normal(n).astype(np.float32)
    bp = bandpass_fft(noise, f_lo, f_hi)
    env = np.maximum(0.0, np.sin(np.linspace(0.0, np.pi, n, dtype=np.float32))) ** 1.7
    s = bp * env * 0.35
    return np.stack([s * 0.92, np.roll(s, 30)], axis=1)


def sfx_coin_clink(dur: float = 0.7) -> np.ndarray:
    n = int(dur * SR)
    t = np.arange(n, dtype=np.float32) / SR
    c = (
        np.sin(2 * np.pi * 2480 * t) * np.exp(-t * 9.5) * 0.35
        + np.sin(2 * np.pi * 3920 * t) * np.exp(-t * 13.0) * 0.25
        + np.sin(2 * np.pi * 5180 * t) * np.exp(-t * 18.0) * 0.16
    ).astype(np.float32)
    return np.stack([c, c * 0.95], axis=1)


def sfx_erasure_sweep(dur: float = 1.8) -> np.ndarray:
    n = int(dur * SR)
    rng = np.random.default_rng(4)
    dust = bandpass_fft(rng.standard_normal(n).astype(np.float32), 1200, 4800)
    t = np.arange(n, dtype=np.float32) / SR
    env = np.maximum(0.0, np.sin(np.linspace(0, np.pi, n, dtype=np.float32))) ** 1.4 * np.exp(-t * 0.6)
    tone = np.sin(2 * np.pi * np.cumsum(440 - 180 * (t / dur)) / SR) * np.exp(-t * 2.0) * 0.18
    s = (dust * env * 0.22 + tone).astype(np.float32)
    return np.stack([s, np.roll(s, 22)], axis=1)


def sfx_dial_click(dur: float = 0.25) -> np.ndarray:
    n = int(dur * SR)
    t = np.arange(n, dtype=np.float32) / SR
    s = (
        np.sin(2 * np.pi * 1600 * t) * np.exp(-t * 55) * 0.45
        + np.sin(2 * np.pi * 640 * t) * np.exp(-t * 32) * 0.35
    ).astype(np.float32)
    return np.stack([s, s], axis=1)


def generate_doc_score(duration_s: float, bpm: float = 92.0) -> np.ndarray:
    """
    Prestige 92 BPM D-minor cinematic documentary score:
    deep warm analog pads, muted felted piano/mallet pulse, soft sub drone,
    resolving gently into open D-major 9th during the final 15 seconds.
    """
    n = int(math.ceil(duration_s * SR))
    beat_s = 60.0 / bpm
    bar_s = beat_s * 4.0

    chords_minor = [
        [50, 57, 62, 65],  # Dm(add9)
        [46, 53, 57, 62],  # Bbmaj7
        [48, 55, 60, 62],  # Csus2
        [45, 52, 57, 60],  # Am7
    ]
    roots_minor = [38, 34, 36, 33]
    chord_outro = [50, 57, 62, 66, 64]  # Open warm Dmaj9

    pad_l = np.zeros(n, dtype=np.float32)
    pad_r = np.zeros(n, dtype=np.float32)
    sub = np.zeros(n, dtype=np.float32)
    piano_l = np.zeros(n, dtype=np.float32)
    piano_r = np.zeros(n, dtype=np.float32)

    num_bars = int(math.ceil(duration_s / bar_s))
    outro_start_s = max(0.0, duration_s - 14.0)

    for b in range(num_bars):
        s0 = int(b * bar_s * SR)
        s1 = min(n, int((b + 1) * bar_s * SR))
        if s1 <= s0:
            continue
        t_bar = b * bar_s
        seg_n = s1 - s0
        ts = np.arange(seg_n, dtype=np.float32) / SR
        c_env = envelope(seg_n, 0.55, 0.65)

        is_outro = t_bar >= outro_start_s
        notes = chord_outro if is_outro else chords_minor[b % len(chords_minor)]
        root = 38 if is_outro else roots_minor[b % len(roots_minor)]

        # Warm orchestral string/analog pad
        for idx, note in enumerate(notes):
            f = midi_to_hz(note)
            det = -0.0028 if idx % 2 == 0 else 0.0028
            wl = np.sin(2 * np.pi * f * (1 - det) * ts) + 0.18 * np.sin(2 * np.pi * f * 2 * ts)
            wr = np.sin(2 * np.pi * f * (1 + det) * ts) + 0.18 * np.sin(2 * np.pi * f * 2 * ts + 0.35)
            pad_l[s0:s1] += wl * c_env * 0.052
            pad_r[s0:s1] += wr * c_env * 0.052

        # Deep warm breathing sub drone
        fr = midi_to_hz(root)
        swell = 0.72 + 0.28 * np.sin(2 * np.pi * (bpm / 120.0) * ts - np.pi / 2)
        sub[s0:s1] += (np.sin(2 * np.pi * fr * ts) + 0.18 * np.sin(2 * np.pi * fr * 2 * ts)) * swell * c_env * 0.17

        # Intimate muted felted piano/mallet pulse (skip opening bar & final tail)
        if 1 <= b < num_bars - 1:
            motif = [notes[0] + 12, notes[2] + 12, notes[1] + 12, notes[3] + 12]
            for beat in range(4):
                if (b + beat) % 2 == 1 and t_bar < 22.0:
                    continue  # sparser during hook & problem
                p0 = s0 + int(beat * beat_s * SR)
                plen = int(beat_s * 2.1 * SR)
                p1 = min(n, p0 + plen)
                if p0 >= n or p1 <= p0:
                    continue
                tp = np.arange(p1 - p0, dtype=np.float32) / SR
                fp = midi_to_hz(motif[beat % len(motif)])
                penv = np.exp(-tp * 2.35) * np.minimum(1.0, tp / 0.015)
                tone = (np.sin(2 * np.pi * fp * tp) + 0.14 * np.sin(2 * np.pi * fp * 2 * tp)) * penv * 0.085
                pan = 0.38 if beat % 2 == 0 else 0.62
                piano_l[p0:p1] += tone * (1.0 - pan)
                piano_r[p0:p1] += tone * pan

    # Gentle lowpass warmth across entire score so it sits smoothly under narration
    left = lowpass_fft(pad_l + piano_l + sub, 2800.0)
    right = lowpass_fft(pad_r + piano_r + sub, 2800.0)
    stereo = np.stack([left, right], axis=1)

    # Smooth fade-in (0.8s) and clean cinematic fade-out (3.2s)
    fi = min(n, int(0.8 * SR))
    fo = min(n, int(3.2 * SR))
    stereo[:fi] *= np.linspace(0.0, 1.0, fi, dtype=np.float32)[:, None]
    stereo[-fo:] *= np.linspace(1.0, 0.0, fo, dtype=np.float32)[:, None]
    return stereo


def run_ffmpeg(args: list[str]) -> None:
    cmd = [FFMPEG, "-y", "-hide_banner", "-loglevel", "error"] + args
    res = subprocess.run(cmd, capture_output=True, text=True)
    if res.returncode != 0:
        raise RuntimeError(f"FFmpeg error: {res.stderr}")


async def synth_scene(scene: dict) -> tuple[Path, list[dict]]:
    raw_mp3 = AUDIO_DIR / f"{scene['id']}_raw.mp3"
    comm = edge_tts.Communicate(
        scene["tts_text"],
        voice=VOICE_ID,
        rate="-4%",
        pitch="-2Hz",
        volume="+0%",
        boundary="WordBoundary",
    )
    words = []
    with open(raw_mp3, "wb") as f:
        async for chunk in comm.stream():
            if chunk["type"] == "audio":
                f.write(chunk["data"])
            elif chunk["type"] == "WordBoundary":
                words.append({
                    "text": chunk["text"],
                    "start": round(chunk["offset"] / 1e7, 4),
                    "end": round((chunk["offset"] + chunk["duration"]) / 1e7, 4),
                })
    return raw_mp3, words


def map_chunks(chunks: list[str], words: list[dict], speech_dur: float, scene_start: float) -> list[dict]:
    w_start = max(0.0, words[0]["start"] - 0.03) if words else 0.0
    w_end = min(speech_dur, words[-1]["end"] + 0.08) if words else speech_dur

    def weight(c: str) -> float:
        clean = c.replace("*", "")
        w = max(1.0, len(clean))
        if "?" in clean or "…" in clean:
            w += 7.0
        elif "." in clean or "—" in clean or "," in clean:
            w += 4.0
        return w

    wts = [weight(c) for c in chunks]
    total = sum(wts)
    span = max(0.3, w_end - w_start)
    out = []
    cur = w_start
    for i, (c, wt) in enumerate(zip(chunks, wts)):
        nxt = w_end if i == len(chunks) - 1 else cur + span * (wt / total)
        out.append({"text": c, "start": round(scene_start + cur, 3), "end": round(scene_start + nxt, 3)})
        cur = nxt
    return out


async def main() -> None:
    print(f"Synthesizing narration with {VOICE_ID}...")
    cursor = 1.20  # cinematic vault-opening lead-in before narrator speaks
    voice_segments = []
    timeline_scenes = []

    for i, sc in enumerate(SCENES):
        raw_mp3, words = await synth_scene(sc)
        wav_p = AUDIO_DIR / f"{sc['id']}.wav"
        run_ffmpeg([
            "-i", str(raw_mp3),
            "-af", "highpass=f=80,acompressor=threshold=-18dB:ratio=2.8:attack=15:release=120,aresample=48000",
            "-ac", "2", "-ar", str(SR), "-c:a", "pcm_s16le", str(wav_p),
        ])
        arr = load_wav(wav_p)
        energy = np.max(np.abs(arr), axis=1)
        nz = np.where(energy > 0.008)[0]
        if len(nz) > 0:
            s0 = max(0, nz[0] - int(0.03 * SR))
            s1 = min(len(arr), nz[-1] + int(0.08 * SR))
            arr = arr[s0:s1]
            shift = s0 / SR
            for w in words:
                w["start"] = max(0.0, w["start"] - shift)
                w["end"] = max(w["start"] + 0.04, w["end"] - shift)

        dur_s = len(arr) / SR
        st = cursor
        en = st + dur_s + sc["pause_after_s"]
        chunks = map_chunks(sc["chunks"], words, dur_s, st)
        timeline_scenes.append({
            "id": sc["id"],
            "act": sc["act"],
            "start": round(0.0 if i == 0 else st - 0.15, 3),
            "speech_start": round(st, 3),
            "speech_end": round(st + dur_s, 3),
            "end": round(en, 3),
            "duration": round(en - (0.0 if i == 0 else st - 0.15), 3),
            "chunks": chunks,
        })
        voice_segments.append((st, arr))
        print(f"  [{sc['id']}] speech={dur_s:.2f}s  [{st:.2f}s -> {en:.2f}s]  words={len(words)}")
        cursor = en

    total_dur = round(cursor, 3)
    total_samples = int(math.ceil(total_dur * SR))
    total_frames = int(math.ceil(total_dur * FPS))
    print(f"\nTOTAL DOCUMENTARY DURATION: {total_dur:.2f}s ({total_frames} frames @ {FPS}fps)")

    voice = np.zeros((total_samples, 2), dtype=np.float32)
    for st, arr in voice_segments:
        a = int(st * SR)
        b = min(total_samples, a + len(arr))
        voice[a:b] += arr[:b - a]

    # Sidechain ducking curve under narration
    blk = int(0.05 * SR)
    nblk = int(math.ceil(total_samples / blk))
    env_b = np.zeros(nblk, dtype=np.float32)
    for k in range(nblk):
        seg = voice[k * blk:min(total_samples, (k + 1) * blk)]
        env_b[k] = 1.0 if float(np.sqrt(np.mean(seg ** 2))) > 0.02 else 0.0
    sm = np.zeros_like(env_b)
    v = 0.0
    for k in range(nblk):
        tgt = env_b[k]
        v += (0.42 if tgt > v else 0.06) * (tgt - v)
        sm[k] = v
    duck = np.interp(
        np.arange(total_samples, dtype=np.float32),
        np.arange(nblk, dtype=np.float32) * blk,
        1.0 - 0.50 * sm,
    ).astype(np.float32)

    print("Synthesizing 92 BPM D-minor cinematic documentary score...")
    music = generate_doc_score(total_dur, bpm=92.0) * (0.42 * duck[:, None])

    print("Placing synchronized documentary SFX cues...")
    sfx = np.zeros((total_samples, 2), dtype=np.float32)
    m = {s["id"]: s for s in timeline_scenes}

    # Scene 1: Vault open + empty reveal hit
    overlay(sfx, sfx_vault_open(2.5), 0.05, 0.52)
    overlay(sfx, sfx_sub_impact(1.7, 105, 32), m["s1_hook"]["speech_start"] + 4.3, 0.55)

    # Scene 2: Subtle transition whoosh + mortgage pulse
    overlay(sfx, sfx_soft_whoosh(0.8), m["s2_problem"]["start"] - 0.1, 0.42)
    overlay(sfx, sfx_glass_chime(1.3, 440.0), m["s2_problem"]["speech_start"] + 4.2, 0.22)

    # Scene 3: Loans create deposits hero chime & sub bloom
    overlay(sfx, sfx_soft_whoosh(0.8, 220, 1500), m["s3_mechanism"]["start"] - 0.1, 0.38)
    overlay(sfx, sfx_sub_impact(1.5, 118, 36), m["s3_mechanism"]["speech_start"] + 5.1, 0.52)
    overlay(sfx, sfx_glass_chime(1.8, 587.33), m["s3_mechanism"]["speech_start"] + 7.2, 0.42)
    overlay(sfx, sfx_glass_chime(1.4, 739.99), m["s3_mechanism"]["speech_start"] + 12.2, 0.28)

    # Scene 4: 97% monolith sub boom + 3% coin clink + repayment erasure sweep
    overlay(sfx, sfx_sub_impact(2.0, 98, 28), m["s4_hidden"]["start"] + 0.05, 0.58)
    overlay(sfx, sfx_coin_clink(0.75), m["s4_hidden"]["speech_start"] + 8.9, 0.45)
    overlay(sfx, sfx_erasure_sweep(2.0), m["s4_hidden"]["speech_end"] - 4.8, 0.55)

    # Scene 5: Mumbai transition + capital ceiling impact + RBI dial click
    overlay(sfx, sfx_soft_whoosh(0.9, 180, 1400), m["s5_realworld"]["start"] - 0.12, 0.40)
    overlay(sfx, sfx_sub_impact(1.3, 120, 38), m["s5_realworld"]["speech_start"] + 10.6, 0.48)
    overlay(sfx, sfx_dial_click(0.25), m["s5_realworld"]["speech_start"] + 15.2, 0.52)

    # Scene 6: Vault close callback + warm resolving chord shimmer
    overlay(sfx, sfx_sub_impact(1.8, 86, 32), m["s6_conclusion"]["start"] + 0.1, 0.38)
    overlay(sfx, sfx_glass_chime(2.6, 587.33), m["s6_conclusion"]["speech_end"] + 0.3, 0.36)

    premix = voice * 0.98 + music + sfx * 0.70
    peak = float(np.max(np.abs(premix)))
    if peak > 0.96:
        premix *= 0.96 / peak

    premix_wav = AUDIO_DIR / "premix.wav"
    master_wav = AUDIO_DIR / "final_master_audio.wav"
    save_wav(premix_wav, premix)
    run_ffmpeg([
        "-i", str(premix_wav),
        "-af", "loudnorm=I=-14:TP=-1.0:LRA=10,aresample=48000",
        "-ac", "2", "-ar", str(SR), "-c:a", "pcm_s16le", str(master_wav),
    ])

    timeline = {
        "title": "How Banks Actually Create Money",
        "voice_id": VOICE_ID,
        "width": 1920,
        "height": 1080,
        "fps": FPS,
        "total_duration": total_dur,
        "total_frames": total_frames,
        "output_filename": "How_Banks_Actually_Create_Money_Doc.mp4",
        "scenes": timeline_scenes,
    }
    tl_path = AUDIO_DIR / "timeline.json"
    tl_path.write_text(json.dumps(timeline, indent=2, ensure_ascii=False), encoding="utf-8")
    print(f"Saved mastered audio: {master_wav}")
    print(f"Saved timeline JSON:  {tl_path}")


if __name__ == "__main__":
    asyncio.run(main())
