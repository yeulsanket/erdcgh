"""
VIRAL V2 Audio Engine — High-Retention YouTube Documentary Mix (Top-1 Style)
- Tighter, curiosity-stacked script (100% factually grounded: BoE 2014 + RBI Dec 2026)
- Faster crisp narration (en-US-AndrewNeural, rate=+8%) with word-level caption grouping
- Driving 120 BPM dark-thriller documentary score (clockwork ticks, pulsing bass, silence drops)
- Punchy Hollywood SFX (whip-whooshes, stamp slams, counter ticks, sub booms, risers)
- Mastered to -13.5 LUFS / -1.0 dBTP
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
AUDIO_DIR = BUILD_DIR / "audio_v2"
AUDIO_DIR.mkdir(parents=True, exist_ok=True)
FFMPEG = imageio_ffmpeg.get_ffmpeg_exe()
SR = 48000
FPS = 30
VOICE_ID = "en-US-AndrewNeural"

SCENES = [
    {
        "id": "v1_hook",
        "pause_after_s": 0.25,
        "tts_text": (
            "Open a bank vault expecting piles of cash? Forget it. "
            "It's practically empty. "
            "Because the biggest lie in finance is that banks lend out your savings."
        ),
    },
    {
        "id": "v2_mystery",
        "pause_after_s": 0.22,
        "tts_text": (
            "Watch what actually happens when Arjun gets approved for a two-hundred-and-fifty-thousand-pound mortgage in London. "
            "No armored truck rolls up. "
            "Nobody's savings account drops by a single penny. "
            "Zero. Nada. Nothing leaves a vault. "
            "So where the hell did that money come from?"
        ),
    },
    {
        "id": "v3_twist",
        "pause_after_s": 0.25,
        "tts_text": (
            "Here's the secret most textbooks got completely backwards. "
            "Banks don't wait for deposits to make loans. "
            "Loans create deposits. "
            "The millisecond Elena taps approve, the bank types two numbers into existence: "
            "an asset, Arjun's promise to pay it back, "
            "and a brand-new digital deposit sitting in his account. "
            "Fresh money. Invented on the spot."
        ),
    },
    {
        "id": "v4_scale",
        "pause_after_s": 0.25,
        "tts_text": (
            "Wait until you see the numbers. "
            "The Bank of England confirms roughly ninety-seven percent of money held by the public isn't cash at all. "
            "It's digital debt created by banks. "
            "Printed notes and coins? Just three percent. "
            "And it gets wilder. "
            "Every time Arjun pays back his mortgage, that principal doesn't sit in a vault. "
            "It gets deleted. Erased forever. "
            "Lending creates money. Repayment destroys it."
        ),
    },
    {
        "id": "v5_power",
        "pause_after_s": 0.22,
        "tts_text": (
            "From London to Mumbai, this invisible engine builds the real world. "
            "One business loan funds new ovens, hires staff, and pays suppliers. "
            "So why can't banks print infinite trillions? "
            "Three massive brakes: capital rules, credit risk, and central banks. "
            "Like India's RBI locking up a three percent cash reserve ratio, "
            "and hiking interest rates to slam the brakes on borrowing."
        ),
    },
    {
        "id": "v6_outro",
        "pause_after_s": 2.4,
        "tts_text": (
            "Money was never metal behind steel doors. "
            "It's a high-stakes game of trust written in light and ledgers. "
            "Born when you borrow. Alive while we believe. "
            "And gone the second you repay."
        ),
    },
]

HIGHLIGHT_WORDS = {
    "empty", "empty.", "lie", "savings.", "250", "£250,000", "two-hundred-and-fifty-thousand-pound",
    "zero", "zero.", "nada", "nada.", "vault.", "backwards.", "loans", "create", "deposits.",
    "millisecond", "two", "asset,", "digital", "deposit", "invented", "spot.",
    "97%", "ninety-seven", "percent", "cash", "debt", "three", "3%", "wilder.",
    "deleted.", "erased", "forever.", "creates", "destroys", "mumbai", "london,",
    "engine", "ovens,", "staff,", "suppliers.", "infinite", "trillions?",
    "three", "brakes:", "capital", "risk,", "rbi", "reserve", "rates", "slam",
    "trust", "borrow.", "repay.", "never", "metal", "gone", "second",
}


def midi_to_hz(m: float) -> float:
    return 440.0 * (2.0 ** ((m - 69.0) / 12.0))


def lowpass(x: np.ndarray, hz: float) -> np.ndarray:
    f = np.fft.rfftfreq(len(x), 1.0 / SR)
    return np.fft.irfft(np.fft.rfft(x) / np.sqrt(1.0 + (f / hz) ** 4), n=len(x)).astype(np.float32)


def bandpass(x: np.ndarray, lo: float, hi: float) -> np.ndarray:
    f = np.fft.rfftfreq(len(x), 1.0 / SR)
    h = (1.0 - 1.0 / np.sqrt(1.0 + (np.maximum(f, 1.0) / lo) ** 4)) / np.sqrt(1.0 + (f / hi) ** 4)
    return np.fft.irfft(np.fft.rfft(x) * h, n=len(x)).astype(np.float32)


def env_ar(n: int, atk: float, rel: float) -> np.ndarray:
    e = np.ones(n, dtype=np.float32)
    a, r = max(1, min(n, int(atk * SR))), max(1, min(n, int(rel * SR)))
    e[:a] = np.linspace(0, 1, a, dtype=np.float32)
    e[-r:] = np.linspace(1, 0, r, dtype=np.float32)
    return e


def save_wav(path: Path, st: np.ndarray) -> None:
    arr = np.clip(np.nan_to_num(st, 0.0), -1.0, 1.0)
    with wave.open(str(path), "wb") as wf:
        wf.setnchannels(2)
        wf.setsampwidth(2)
        wf.setframerate(SR)
        wf.writeframes((arr * 32767.0).astype(np.int16).tobytes())


def load_wav(path: Path) -> np.ndarray:
    with wave.open(str(path), "rb") as wf:
        ch = wf.getnchannels()
        raw = wf.readframes(wf.getnframes())
    d = np.frombuffer(raw, dtype=np.int16).astype(np.float32) / 32768.0
    return np.stack([d, d], axis=1) if ch == 1 else d.reshape(-1, ch)[:, :2]


def put(dst: np.ndarray, clip: np.ndarray, t_s: float, gain: float = 1.0) -> None:
    s0 = int(max(0.0, t_s) * SR)
    if s0 >= len(dst):
        return
    if clip.ndim == 1:
        clip = np.stack([clip, clip], axis=1)
    s1 = min(len(dst), s0 + len(clip))
    dst[s0:s1] += clip[:s1 - s0] * gain


# ── Punchy Viral YouTube SFX Kit ─────────────────────────────────────────────
def sfx_boom(dur=1.4, f0=140.0, f1=30.0) -> np.ndarray:
    n = int(dur * SR); t = np.arange(n, dtype=np.float32) / SR
    f = f1 + (f0 - f1) * np.exp(-t * 9.0)
    sub = np.tanh(np.sin(2 * np.pi * np.cumsum(f) / SR) * 1.9) * np.exp(-t * 2.8)
    rng = np.random.default_rng(11)
    crack = lowpass(rng.standard_normal(n).astype(np.float32), 1400) * np.exp(-t * 8.5) * 0.25
    s = (sub * 0.8 + crack) * np.minimum(1.0, t / 0.005)
    return np.stack([s, s], axis=1)


def sfx_whip(dur=0.38, f_lo=260, f_hi=3200) -> np.ndarray:
    n = int(dur * SR)
    rng = np.random.default_rng(12)
    bp = bandpass(rng.standard_normal(n).astype(np.float32), f_lo, f_hi)
    w = np.maximum(0.0, np.sin(np.linspace(0, np.pi, n, dtype=np.float32))) ** 2.2
    s = bp * w * 0.55
    return np.stack([s, np.roll(s, 36)], axis=1)


def sfx_riser(dur=1.15) -> np.ndarray:
    n = int(dur * SR); t = np.arange(n, dtype=np.float32) / SR
    p = t / dur
    freq = 120.0 * (2.0 ** (p * 3.1))
    tone = np.sin(2 * np.pi * np.cumsum(freq) / SR) * (p ** 2.1) * 0.30
    rng = np.random.default_rng(13)
    noise = bandpass(rng.standard_normal(n).astype(np.float32), 400, 4200) * (p ** 2.4) * 0.25
    s = (tone + noise) * np.minimum(1.0, (1.0 - p) / 0.03)
    return np.stack([s, np.roll(s, 18)], axis=1)


def sfx_stamp_slam() -> np.ndarray:
    n = int(0.45 * SR); t = np.arange(n, dtype=np.float32) / SR
    thud = np.sin(2 * np.pi * (190 * np.exp(-t * 18) + 42) * t) * np.exp(-t * 11) * 0.9
    rng = np.random.default_rng(14)
    snap = bandpass(rng.standard_normal(n).astype(np.float32), 900, 5000) * np.exp(-t * 36) * 0.5
    s = np.tanh((thud + snap) * 1.4)
    return np.stack([s, s], axis=1)


def sfx_counter_ticks(count=12, span=0.8) -> np.ndarray:
    n = int((span + 0.1) * SR); out = np.zeros(n, dtype=np.float32)
    step = span / count
    for i in range(count):
        s0 = int(i * step * SR)
        ln = int(0.035 * SR)
        tt = np.arange(ln, dtype=np.float32) / SR
        hz = 1350 + i * 95
        out[s0:s0 + ln] += np.sin(2 * np.pi * hz * tt) * np.exp(-tt * 75) * 0.28
    return np.stack([out, out], axis=1)


def sfx_glass_hit(hz=659.25, dur=1.2) -> np.ndarray:
    n = int(dur * SR); t = np.arange(n, dtype=np.float32) / SR
    l = np.zeros(n, dtype=np.float32); r = np.zeros(n, dtype=np.float32)
    for mult, amp, dec in [(1.0, 0.5, 3.0), (1.5, 0.3, 3.8), (2.0, 0.22, 4.5), (3.0, 0.12, 6.2)]:
        e = np.exp(-t * dec) * np.minimum(1.0, t / 0.006)
        l += np.sin(2 * np.pi * hz * mult * t) * e * amp
        r += np.sin(2 * np.pi * hz * mult * 1.003 * t + 0.5) * e * amp
    return np.stack([l, r], axis=1)


def sfx_glitch_delete(dur=0.85) -> np.ndarray:
    n = int(dur * SR); t = np.arange(n, dtype=np.float32) / SR
    rng = np.random.default_rng(15)
    f = 920 * np.exp(-t * 3.8) + 90
    s = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 3.2) * 0.35
    chop = ((np.sin(2 * np.pi * 24 * t) > -0.2).astype(np.float32) * 0.7 + 0.3)
    sh = bandpass(rng.standard_normal(n).astype(np.float32), 1400, 6200) * np.exp(-t * 2.5) * 0.26 * chop
    out = s + sh
    return np.stack([out, np.roll(out, 28)], axis=1)


# ── Driving 120 BPM Dark-Thriller Documentary Score ──────────────────────────
def generate_thriller_score(dur_s: float, drop_windows: list[tuple[float, float]]) -> np.ndarray:
    bpm = 120.0
    beat_s = 60.0 / bpm  # 0.5s
    bar_s = beat_s * 4.0  # 2.0s
    n = int(math.ceil(dur_s * SR))
    rng = np.random.default_rng(77)

    # Aggressive dark prestige progression (MagnatesMedia / ColdFusion feel)
    chords = [
        [45, 52, 57, 60],  # Am
        [41, 48, 53, 57],  # Fmaj7
        [43, 50, 55, 59],  # G6
        [40, 47, 52, 56],  # E7/Em tension
    ]
    roots = [33, 29, 31, 28]  # A1, F1, G1, E1

    pad_l = np.zeros(n, dtype=np.float32)
    pad_r = np.zeros(n, dtype=np.float32)
    bass = np.zeros(n, dtype=np.float32)
    perc = np.zeros(n, dtype=np.float32)
    tick_l = np.zeros(n, dtype=np.float32)
    tick_r = np.zeros(n, dtype=np.float32)

    num_bars = int(math.ceil(dur_s / bar_s))
    for b in range(num_bars):
        ci = b % 4
        s0 = int(b * bar_s * SR)
        s1 = min(n, int((b + 1) * bar_s * SR))
        if s1 <= s0:
            continue
        sn = s1 - s0
        ts = np.arange(sn, dtype=np.float32) / SR
        ce = env_ar(sn, 0.14, 0.18)

        # Dark cinematic saw-warmed string pad
        for idx, note in enumerate(chords[ci]):
            f = midi_to_hz(note)
            det = -0.004 if idx % 2 == 0 else 0.004
            wl = np.sin(2 * np.pi * f * (1 - det) * ts) + 0.35 * np.sin(2 * np.pi * f * 2 * ts)
            wr = np.sin(2 * np.pi * f * (1 + det) * ts) + 0.35 * np.sin(2 * np.pi * f * 2 * ts + 0.3)
            pad_l[s0:s1] += wl * ce * 0.052
            pad_r[s0:s1] += wr * ce * 0.052

        # Punchy 8th-note dark pulsing sub-bass drive
        f_r = midi_to_hz(roots[ci])
        eighth_s = beat_s / 2.0
        for e_i in range(8):
            e0 = s0 + int(e_i * eighth_s * SR)
            elen = int(eighth_s * 0.92 * SR)
            e1 = min(n, e0 + elen)
            if e0 >= n or e1 <= e0:
                continue
            te = np.arange(e1 - e0, dtype=np.float32) / SR
            p_env = np.exp(-te * 6.8) * np.minimum(1.0, te / 0.006)
            bw = np.tanh((np.sin(2 * np.pi * f_r * te) + 0.5 * np.sin(2 * np.pi * f_r * 2 * te)) * 1.6)
            bass[e0:e1] += bw * p_env * (0.28 if e_i % 2 == 0 else 0.19)

        # Tight cinematic kick on 1 & 3 + suspense clockwork 16th/8th tick
        for q in range(4):
            q0 = s0 + int(q * beat_s * SR)
            if q in (0, 2):
                kl = min(n - q0, int(0.24 * SR))
                if kl > 0:
                    tk = np.arange(kl, dtype=np.float32) / SR
                    kf = 42.0 + 115.0 * np.exp(-tk * 26)
                    perc[q0:q0 + kl] += np.sin(2 * np.pi * np.cumsum(kf) / SR) * np.exp(-tk * 11) * 0.42
            # Clockwork ticking pulse
            for h in (0, 1):
                h0 = q0 + int(h * (beat_s / 2.0) * SR)
                hl = min(n - h0, int(0.035 * SR))
                if hl > 0:
                    th = np.arange(hl, dtype=np.float32) / SR
                    tk_s = bandpass(rng.standard_normal(hl).astype(np.float32), 3800, 9500) * np.exp(-th * 95) * (0.14 if h == 0 else 0.08)
                    if (q * 2 + h) % 2 == 0:
                        tick_l[h0:h0 + hl] += tk_s
                    else:
                        tick_r[h0:h0 + hl] += tk_s

    left = lowpass(pad_l + bass * 0.8 + perc * 0.85, 3600) + tick_l
    right = lowpass(pad_r + bass * 0.8 + perc * 0.85, 3600) + tick_r
    st = np.stack([left, right], axis=1)

    # Apply dramatic cut-to-silence micro-drops before twist reveals!
    gate = np.ones(n, dtype=np.float32)
    for d0, d1 in drop_windows:
        a = max(0, int(d0 * SR)); b = min(n, int(d1 * SR))
        if b > a:
            fade = min((b - a) // 3, int(0.08 * SR))
            gate[a:b] = 0.08
            gate[a:a + fade] = np.linspace(1.0, 0.08, fade)
            gate[b - fade:b] = np.linspace(0.08, 1.0, fade)
    st *= gate[:, None]

    # Fast slam-in, smooth 2.0s outro fade
    fi = min(n, int(0.15 * SR)); fo = min(n, int(2.0 * SR))
    st[:fi] *= np.linspace(0, 1, fi)[:, None]
    st[-fo:] *= np.linspace(1, 0, fo)[:, None]
    return st


def run_ffmpeg(args: list[str]) -> None:
    res = subprocess.run([FFMPEG, "-y", "-hide_banner", "-loglevel", "error"] + args, capture_output=True, text=True)
    if res.returncode != 0:
        raise RuntimeError(res.stderr)


async def synth(sc: dict) -> tuple[Path, list[dict]]:
    mp3 = AUDIO_DIR / f"{sc['id']}.mp3"
    comm = edge_tts.Communicate(
        sc["tts_text"], voice=VOICE_ID, rate="+8%", pitch="-1Hz", volume="+0%", boundary="WordBoundary"
    )
    words = []
    with open(mp3, "wb") as f:
        async for ch in comm.stream():
            if ch["type"] == "audio":
                f.write(ch["data"])
            elif ch["type"] == "WordBoundary":
                words.append({
                    "text": ch["text"],
                    "start": round(ch["offset"] / 1e7, 4),
                    "end": round((ch["offset"] + ch["duration"]) / 1e7, 4),
                })
    return mp3, words


def group_kinetic_captions(words: list[dict], scene_start: float) -> list[dict]:
    """Group exact TTS words into punchy 2–4 word viral documentary bursts."""
    caps = []
    i = 0
    while i < len(words):
        grp = []
        while i < len(words) and len(grp) < 3:
            w = words[i]
            grp.append(w)
            i += 1
            if any(p in w["text"] for p in (".", "?", "!", ",")) and len(grp) >= 2:
                break
        if grp:
            txt_parts = []
            for w in grp:
                clean = w["text"].lower().strip(".,?!:")
                raw_l = w["text"].lower()
                is_hl = (clean in HIGHLIGHT_WORDS or raw_l in HIGHLIGHT_WORDS or any(ch.isdigit() for ch in w["text"]))
                txt_parts.append(f"*{w['text']}*" if is_hl else w["text"])
            caps.append({
                "text": " ".join(txt_parts),
                "start": round(scene_start + grp[0]["start"], 3),
                "end": round(scene_start + grp[-1]["end"] + 0.08, 3),
            })
    return caps


async def main():
    print(f"Synthesizing VIRAL V2 narration ({VOICE_ID} @ +8%)...")
    cursor = 0.35
    voice_segs = []
    tl_scenes = []

    for i, sc in enumerate(SCENES):
        mp3, words = await synth(sc)
        wav = AUDIO_DIR / f"{sc['id']}.wav"
        run_ffmpeg([
            "-i", str(mp3),
            "-af", "highpass=f=85,equalizer=f=3200:t=q:w=1.2:g=2.5,acompressor=threshold=-16dB:ratio=3.6:attack=8:release=90,aresample=48000",
            "-ac", "2", "-ar", str(SR), "-c:a", "pcm_s16le", str(wav),
        ])
        arr = load_wav(wav)
        en = np.max(np.abs(arr), axis=1)
        nz = np.where(en > 0.008)[0]
        if len(nz) > 0:
            s0 = max(0, nz[0] - int(0.02 * SR))
            s1 = min(len(arr), nz[-1] + int(0.06 * SR))
            arr = arr[s0:s1]
            sh = s0 / SR
            for w in words:
                w["start"] = max(0.0, w["start"] - sh)
                w["end"] = max(w["start"] + 0.03, w["end"] - sh)

        dur_s = len(arr) / SR
        st = cursor
        end = st + dur_s + sc["pause_after_s"]
        caps = group_kinetic_captions(words, st)
        tl_scenes.append({
            "id": sc["id"],
            "start": round(0.0 if i == 0 else st - 0.08, 3),
            "speech_start": round(st, 3),
            "speech_end": round(st + dur_s, 3),
            "end": round(end, 3),
            "caps": caps,
        })
        voice_segs.append((st, arr))
        print(f"  [{sc['id']}] speech={dur_s:.2f}s [{st:.2f} -> {end:.2f}] words={len(words)} caps={len(caps)}")
        cursor = end

    total_dur = round(cursor, 3)
    total_samples = int(math.ceil(total_dur * SR))
    total_frames = int(math.ceil(total_dur * FPS))
    print(f"\nVIRAL V2 TOTAL DURATION: {total_dur:.2f}s ({total_frames} frames @ {FPS}fps)")

    voice = np.zeros((total_samples, 2), dtype=np.float32)
    for st, arr in voice_segs:
        a = int(st * SR); b = min(total_samples, a + len(arr))
        voice[a:b] += arr[:b - a]

    # Dynamic sidechain ducking
    blk = int(0.04 * SR); nb = int(math.ceil(total_samples / blk))
    ev = np.array([1.0 if float(np.sqrt(np.mean(voice[k * blk:min(total_samples, (k + 1) * blk)] ** 2))) > 0.025 else 0.0 for k in range(nb)], dtype=np.float32)
    sm = np.zeros_like(ev); vv = 0.0
    for k in range(nb):
        vv += (0.55 if ev[k] > vv else 0.09) * (ev[k] - vv)
        sm[k] = vv
    duck = np.interp(np.arange(total_samples, dtype=np.float32), np.arange(nb, dtype=np.float32) * blk, 1.0 - 0.44 * sm).astype(np.float32)

    ms = {s["id"]: s for s in tl_scenes}
    # Dramatic music silence drops right before huge punchlines!
    drops = [
        (ms["v1_hook"]["speech_start"] + 2.5, ms["v1_hook"]["speech_start"] + 3.25),
        (ms["v3_twist"]["speech_start"] + 4.8, ms["v3_twist"]["speech_start"] + 5.55),
        (ms["v4_scale"]["speech_start"] + 9.4, ms["v4_scale"]["speech_start"] + 10.1),
    ]
    print("Synthesizing 120 BPM dark-thriller documentary score...")
    music = generate_thriller_score(total_dur, drops) * (0.34 * duck[:, None])

    print("Layering dense Hollywood SFX hits...")
    sfx = np.zeros((total_samples, 2), dtype=np.float32)
    put(sfx, sfx_boom(1.5, 160, 28), 0.0, 0.72)
    put(sfx, sfx_stamp_slam(), ms["v1_hook"]["speech_start"] + 3.2, 0.65)
    put(sfx, sfx_riser(1.1), ms["v2_mystery"]["start"] - 0.85, 0.44)
    put(sfx, sfx_whip(0.35), ms["v2_mystery"]["start"], 0.55)
    put(sfx, sfx_counter_ticks(14, 0.85), ms["v2_mystery"]["speech_start"] + 2.8, 0.45)
    put(sfx, sfx_stamp_slam(), ms["v2_mystery"]["speech_start"] + 8.6, 0.62)

    put(sfx, sfx_riser(1.15), ms["v3_twist"]["start"] - 0.85, 0.45)
    put(sfx, sfx_whip(0.34), ms["v3_twist"]["start"], 0.55)
    put(sfx, sfx_boom(1.6, 150, 30), ms["v3_twist"]["speech_start"] + 5.5, 0.74)
    put(sfx, sfx_glass_hit(659.25, 1.4), ms["v3_twist"]["speech_start"] + 7.4, 0.50)
    put(sfx, sfx_counter_ticks(10, 0.65), ms["v3_twist"]["speech_start"] + 11.4, 0.40)

    put(sfx, sfx_whip(0.36), ms["v4_scale"]["start"], 0.56)
    put(sfx, sfx_boom(1.7, 130, 28), ms["v4_scale"]["speech_start"] + 2.1, 0.72)
    put(sfx, sfx_glass_hit(880.0, 1.0), ms["v4_scale"]["speech_start"] + 9.9, 0.48)
    put(sfx, sfx_glitch_delete(0.95), ms["v4_scale"]["speech_end"] - 4.2, 0.66)
    put(sfx, sfx_stamp_slam(), ms["v4_scale"]["speech_end"] - 1.4, 0.58)

    put(sfx, sfx_whip(0.38), ms["v5_power"]["start"], 0.55)
    put(sfx, sfx_counter_ticks(8, 0.55), ms["v5_power"]["speech_start"] + 3.8, 0.36)
    put(sfx, sfx_stamp_slam(), ms["v5_power"]["speech_start"] + 9.8, 0.68)
    put(sfx, sfx_glass_hit(587.33, 0.9), ms["v5_power"]["speech_start"] + 13.8, 0.40)

    put(sfx, sfx_riser(1.0), ms["v6_outro"]["start"] - 0.8, 0.42)
    put(sfx, sfx_boom(1.8, 120, 26), ms["v6_outro"]["start"] + 0.02, 0.68)
    put(sfx, sfx_glass_hit(587.33, 2.2), ms["v6_outro"]["speech_end"] + 0.1, 0.42)

    pre = voice * 0.98 + music + sfx * 0.66
    pk = float(np.max(np.abs(pre)))
    if pk > 0.96:
        pre *= 0.96 / pk

    raw_wav = AUDIO_DIR / "premix_v2.wav"
    master_wav = AUDIO_DIR / "final_master_v2.wav"
    save_wav(raw_wav, pre)
    run_ffmpeg([
        "-i", str(raw_wav),
        "-af", "loudnorm=I=-13.5:TP=-1.0:LRA=9,aresample=48000",
        "-ac", "2", "-ar", str(SR), "-c:a", "pcm_s16le", str(master_wav),
    ])

    tl = {
        "title": "How Banks Actually Create Money (VIRAL V2)",
        "voice_id": VOICE_ID,
        "width": 1920, "height": 1080, "fps": FPS,
        "total_duration": total_dur, "total_frames": total_frames,
        "output_filename": "How_Banks_Actually_Create_Money_VIRAL_V2.mp4",
        "scenes": tl_scenes,
    }
    tl_path = AUDIO_DIR / "timeline_v2.json"
    tl_path.write_text(json.dumps(tl, indent=2, ensure_ascii=False), encoding="utf-8")
    print(f"Saved: {master_wav}")
    print(f"Saved: {tl_path}")


if __name__ == "__main__":
    asyncio.run(main())
