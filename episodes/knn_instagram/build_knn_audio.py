"""
AI WITH SANKET — KNN Instagram Reel (9:16, 1080x1920, 30fps)
VIRAL V2 High-Retention Audio Engine:
- Strictly uses locked assets/voice_profile/AI_WITH_SANKET_MASTER_VOICE.json
- 120 BPM dark-thriller electronic score + silence drops before plot twists
- Dense Hollywood SFX (boom, radar ping, whips, stamp slams, counter ticks, glitch)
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

EP_DIR = Path(__file__).resolve().parent
ROOT = EP_DIR.parent.parent
VOICE_PROFILE_PATH = ROOT / "assets" / "voice_profile" / "AI_WITH_SANKET_MASTER_VOICE.json"
AUDIO_DIR = EP_DIR / "audio"
AUDIO_DIR.mkdir(parents=True, exist_ok=True)
FFMPEG = imageio_ffmpeg.get_ffmpeg_exe()
SR = 48000
FPS = 30

SCENES = [
    {
        "id": "k1_hook",
        "pause_after_s": 0.16,
        "tts_text": (
            "Forget neural networks. "
            "One of the smartest AI algorithms literally just asks its neighbors. "
            "It's called K-Nearest Neighbors."
        ),
        "caps": [
            "Forget *neural networks.*",
            "One of the *smartest*",
            "AI algorithms literally",
            "asks its *neighbors.*",
            "*K-Nearest Neighbors.*",
        ],
    },
    {
        "id": "k2_setup",
        "pause_after_s": 0.16,
        "tts_text": (
            "Imagine a mystery dot drops onto this chart. "
            "Red team or Blue team? "
            "KNN doesn't draw a line. "
            "It pulls out a radar and measures the exact distance to every single point."
        ),
        "caps": [
            "A *mystery dot* drops.",
            "*RED* team or *BLUE?*",
            "No complex math.",
            "No curve. No line.",
            "It *measures distance*",
            "to *every point.*",
        ],
    },
    {
        "id": "k3_kflip",
        "pause_after_s": 0.18,
        "tts_text": (
            "Now watch the plot twist. "
            "At K equals 1, the closest neighbor is Red. So it votes Red. "
            "Expand to K equals 3? Two Blue, one Red. It flips to Blue. "
            "Expand to K equals 5? Three Red, two Blue. It flips back to Red! "
            "Choosing K changes everything."
        ),
        "caps": [
            "Now watch the *twist.*",
            "*K = 1?* Closest is *RED.*",
            "Expand to *K = 3.*",
            "2 Blue · 1 Red.",
            "It *FLIPS* to *BLUE.*",
            "Expand to *K = 5.*",
            "3 Red · 2 Blue.",
            "*FLIPS BACK* to *RED!*",
            "*K changes everything.*",
        ],
    },
    {
        "id": "k4_secret",
        "pause_after_s": 0.16,
        "tts_text": (
            "Here's the crazy secret. "
            "KNN is a lazy learner. Zero training phase. "
            "It just memorizes all data and panics at prediction time. "
            "So on millions of rows, it gets super slow. "
            "And always scale your features — or huge numbers like salary crush tiny numbers like age."
        ),
        "caps": [
            "The *crazy secret:*",
            "It's a *LAZY LEARNER.*",
            "*Zero* training phase.",
            "Millions of rows?",
            "Gets *SLOW.*",
            "Always *scale features*",
            "or *salary* crushes *age.*",
        ],
    },
    {
        "id": "k5_realworld",
        "pause_after_s": 1.35,
        "tts_text": (
            "Yet Netflix, spam filters, and fraud engines still love it for quick pattern matches. "
            "Simple. Visual. Deadly effective. "
            "Follow AI with Sanket for more AI in 60 seconds."
        ),
        "caps": [
            "*Netflix.* Spam filters.",
            "*Fraud detection.*",
            "Simple. *Visual.*",
            "*Deadly effective.*",
            "Follow *AI WITH SANKET*",
            "for AI in *60 seconds.*",
        ],
    },
]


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


def sfx_boom(dur=1.2, f0=145.0, f1=30.0) -> np.ndarray:
    n = int(dur * SR); t = np.arange(n, dtype=np.float32) / SR
    f = f1 + (f0 - f1) * np.exp(-t * 9.5)
    sub = np.tanh(np.sin(2 * np.pi * np.cumsum(f) / SR) * 1.9) * np.exp(-t * 3.0)
    rng = np.random.default_rng(21)
    crack = lowpass(rng.standard_normal(n).astype(np.float32), 1400) * np.exp(-t * 9.0) * 0.25
    s = (sub * 0.8 + crack) * np.minimum(1.0, t / 0.005)
    return np.stack([s, s], axis=1)


def sfx_whip(dur=0.34, lo=280, hi=3400) -> np.ndarray:
    n = int(dur * SR); rng = np.random.default_rng(22)
    bp = bandpass(rng.standard_normal(n).astype(np.float32), lo, hi)
    w = np.maximum(0.0, np.sin(np.linspace(0, np.pi, n, dtype=np.float32))) ** 2.2
    s = bp * w * 0.56
    return np.stack([s, np.roll(s, 30)], axis=1)


def sfx_stamp_slam() -> np.ndarray:
    n = int(0.42 * SR); t = np.arange(n, dtype=np.float32) / SR
    thud = np.sin(2 * np.pi * (195 * np.exp(-t * 18) + 44) * t) * np.exp(-t * 11) * 0.9
    rng = np.random.default_rng(23)
    snap = bandpass(rng.standard_normal(n).astype(np.float32), 950, 5200) * np.exp(-t * 36) * 0.5
    s = np.tanh((thud + snap) * 1.4)
    return np.stack([s, s], axis=1)


def sfx_radar_ping(hz=1180.0, dur=0.85) -> np.ndarray:
    n = int(dur * SR); t = np.arange(n, dtype=np.float32) / SR
    s = (np.sin(2 * np.pi * hz * t) * np.exp(-t * 5.2) * 0.42
         + np.sin(2 * np.pi * hz * 2.0 * t) * np.exp(-t * 9.5) * 0.16)
    return np.stack([s, np.roll(s, 20)], axis=1)


def sfx_riser(dur=0.95) -> np.ndarray:
    n = int(dur * SR); t = np.arange(n, dtype=np.float32) / SR
    p = t / dur
    freq = 140.0 * (2.0 ** (p * 3.0))
    tone = np.sin(2 * np.pi * np.cumsum(freq) / SR) * (p ** 2.1) * 0.28
    rng = np.random.default_rng(24)
    noise = bandpass(rng.standard_normal(n).astype(np.float32), 450, 4400) * (p ** 2.4) * 0.24
    s = (tone + noise) * np.minimum(1.0, (1.0 - p) / 0.03)
    return np.stack([s, np.roll(s, 18)], axis=1)


def sfx_flip_chime(hz=784.0, dur=0.65) -> np.ndarray:
    n = int(dur * SR); t = np.arange(n, dtype=np.float32) / SR
    l = (np.sin(2 * np.pi * hz * t) * 0.45 + np.sin(2 * np.pi * hz * 1.5 * t) * 0.22) * np.exp(-t * 5.5)
    r = (np.sin(2 * np.pi * hz * 1.003 * t) * 0.45 + np.sin(2 * np.pi * hz * 1.503 * t) * 0.22) * np.exp(-t * 5.5)
    return np.stack([l, r], axis=1)


def generate_thriller_score(dur_s: float, drops: list[tuple[float, float]]) -> np.ndarray:
    bpm = 120.0
    beat_s = 60.0 / bpm
    bar_s = beat_s * 4.0
    n = int(math.ceil(dur_s * SR))
    rng = np.random.default_rng(88)
    chords = [
        [45, 52, 57, 60],  # Am
        [41, 48, 53, 57],  # Fmaj7
        [43, 50, 55, 59],  # G6
        [40, 47, 52, 56],  # Em7
    ]
    roots = [33, 29, 31, 28]
    pad_l = np.zeros(n, dtype=np.float32)
    pad_r = np.zeros(n, dtype=np.float32)
    bass = np.zeros(n, dtype=np.float32)
    perc = np.zeros(n, dtype=np.float32)
    tick_l = np.zeros(n, dtype=np.float32)
    tick_r = np.zeros(n, dtype=np.float32)

    for b in range(int(math.ceil(dur_s / bar_s))):
        ci = b % 4
        s0 = int(b * bar_s * SR); s1 = min(n, int((b + 1) * bar_s * SR))
        if s1 <= s0: continue
        sn = s1 - s0; ts = np.arange(sn, dtype=np.float32) / SR
        ce = env_ar(sn, 0.14, 0.18)
        for idx, note in enumerate(chords[ci]):
            f = midi_to_hz(note); det = -0.004 if idx % 2 == 0 else 0.004
            pad_l[s0:s1] += (np.sin(2*np.pi*f*(1-det)*ts) + 0.35*np.sin(2*np.pi*f*2*ts)) * ce * 0.052
            pad_r[s0:s1] += (np.sin(2*np.pi*f*(1+det)*ts) + 0.35*np.sin(2*np.pi*f*2*ts+0.3)) * ce * 0.052
        f_r = midi_to_hz(roots[ci]); eighth = beat_s / 2.0
        for e_i in range(8):
            e0 = s0 + int(e_i * eighth * SR); e1 = min(n, e0 + int(eighth * 0.92 * SR))
            if e0 >= n or e1 <= e0: continue
            te = np.arange(e1 - e0, dtype=np.float32) / SR
            bw = np.tanh((np.sin(2*np.pi*f_r*te) + 0.5*np.sin(2*np.pi*f_r*2*te)) * 1.6)
            bass[e0:e1] += bw * np.exp(-te * 6.8) * np.minimum(1.0, te / 0.006) * (0.28 if e_i % 2 == 0 else 0.19)
        for q in range(4):
            q0 = s0 + int(q * beat_s * SR)
            if q in (0, 2):
                kl = min(n - q0, int(0.24 * SR))
                if kl > 0:
                    tk = np.arange(kl, dtype=np.float32) / SR
                    perc[q0:q0+kl] += np.sin(2*np.pi*np.cumsum(42+115*np.exp(-tk*26))/SR) * np.exp(-tk*11) * 0.42
            for h in (0, 1):
                h0 = q0 + int(h * (beat_s / 2.0) * SR); hl = min(n - h0, int(0.035 * SR))
                if hl > 0:
                    th = np.arange(hl, dtype=np.float32) / SR
                    tk_s = bandpass(rng.standard_normal(hl).astype(np.float32), 3800, 9500) * np.exp(-th * 95) * (0.14 if h == 0 else 0.08)
                    if (q*2 + h) % 2 == 0: tick_l[h0:h0+hl] += tk_s
                    else: tick_r[h0:h0+hl] += tk_s

    left = lowpass(pad_l + bass * 0.8 + perc * 0.85, 3600) + tick_l
    right = lowpass(pad_r + bass * 0.8 + perc * 0.85, 3600) + tick_r
    st = np.stack([left, right], axis=1)

    gate = np.ones(n, dtype=np.float32)
    for d0, d1 in drops:
        a = max(0, int(d0 * SR)); b = min(n, int(d1 * SR))
        if b > a:
            fd = min((b - a) // 3, int(0.06 * SR))
            gate[a:b] = 0.07
            gate[a:a+fd] = np.linspace(1.0, 0.07, fd)
            gate[b-fd:b] = np.linspace(0.07, 1.0, fd)
    st *= gate[:, None]
    fi, fo = min(n, int(0.12 * SR)), min(n, int(1.4 * SR))
    st[:fi] *= np.linspace(0, 1, fi)[:, None]
    st[-fo:] *= np.linspace(1, 0, fo)[:, None]
    return st


def run_ffmpeg(args: list[str]) -> None:
    res = subprocess.run([FFMPEG, "-y", "-hide_banner", "-loglevel", "error"] + args, capture_output=True, text=True)
    if res.returncode != 0:
        raise RuntimeError(res.stderr)


def map_caps(phrases: list[str], st: float, dur_s: float) -> list[dict]:
    def wt(s):
        cl = s.replace("*", "")
        w = max(2.0, len(cl))
        if any(p in cl for p in (".", "?", "!")): w += 5.0
        elif "," in cl: w += 2.2
        return w
    ws = [wt(p) for p in phrases]; tot = sum(ws); cur = st; out = []
    for i, (ph, w) in enumerate(zip(phrases, ws)):
        nxt = st + dur_s if i == len(phrases) - 1 else cur + dur_s * (w / tot)
        out.append({"text": ph, "start": round(cur, 3), "end": round(nxt, 3)})
        cur = nxt
    return out


async def main():
    profile = json.loads(VOICE_PROFILE_PATH.read_text(encoding="utf-8"))
    voice_id = profile["voice_id"]
    rate = profile["prosody"]["rate"]
    pitch = profile["prosody"]["pitch"]
    vchain = profile["ffmpeg_voice_chain"]
    print(f"Using LOCKED voice profile: {profile['profile_name']} ({voice_id}, {rate}, {pitch})")

    cursor = 0.22
    voice_segs = []
    tl_scenes = []

    for i, sc in enumerate(SCENES):
        mp3 = AUDIO_DIR / f"{sc['id']}.mp3"
        comm = edge_tts.Communicate(sc["tts_text"], voice=voice_id, rate=rate, pitch=pitch, volume="+0%")
        await comm.save(str(mp3))

        wav = AUDIO_DIR / f"{sc['id']}.wav"
        run_ffmpeg(["-i", str(mp3), "-af", f"{vchain},aresample={SR}", "-ac", "2", "-ar", str(SR), "-c:a", "pcm_s16le", str(wav)])
        arr = load_wav(wav)
        nz = np.where(np.max(np.abs(arr), axis=1) > 0.008)[0]
        if len(nz) > 0:
            arr = arr[max(0, nz[0] - int(0.02 * SR)):min(len(arr), nz[-1] + int(0.05 * SR))]
        dur_s = len(arr) / SR
        st = cursor
        end = st + dur_s + sc["pause_after_s"]
        tl_scenes.append({
            "id": sc["id"],
            "start": round(0.0 if i == 0 else st - 0.06, 3),
            "speech_start": round(st, 3),
            "speech_end": round(st + dur_s, 3),
            "end": round(end, 3),
            "caps": map_caps(sc["caps"], st, dur_s),
        })
        voice_segs.append((st, arr))
        print(f"  [{sc['id']}] speech={dur_s:.2f}s [{st:.2f} -> {end:.2f}]")
        cursor = end

    total_dur = round(cursor, 3)
    total_samples = int(math.ceil(total_dur * SR))
    total_frames = int(math.ceil(total_dur * FPS))
    print(f"\nKNN REEL TOTAL DURATION: {total_dur:.2f}s ({total_frames} frames @ {FPS}fps)")

    voice = np.zeros((total_samples, 2), dtype=np.float32)
    for st, arr in voice_segs:
        a = int(st * SR); b = min(total_samples, a + len(arr))
        voice[a:b] += arr[:b - a]

    blk = int(0.04 * SR); nb = int(math.ceil(total_samples / blk))
    ev = np.array([1.0 if float(np.sqrt(np.mean(voice[k*blk:min(total_samples,(k+1)*blk)]**2))) > 0.02 else 0.0 for k in range(nb)], dtype=np.float32)
    sm = np.zeros_like(ev); vv = 0.0
    for k in range(nb):
        vv += (0.55 if ev[k] > vv else 0.09) * (ev[k] - vv); sm[k] = vv
    duck = np.interp(np.arange(total_samples, dtype=np.float32), np.arange(nb, dtype=np.float32) * blk, 1.0 - 0.44 * sm).astype(np.float32)

    m = {s["id"]: s for s in tl_scenes}
    k3 = m["k3_kflip"]
    drops = [
        (k3["start"] + 0.0, k3["start"] + 0.65),
        (k3["speech_start"] + (k3["speech_end"] - k3["speech_start"]) * 0.56, k3["speech_start"] + (k3["speech_end"] - k3["speech_start"]) * 0.61),
    ]
    print("Synthesizing 120 BPM dark-thriller score...")
    music = generate_thriller_score(total_dur, drops) * (0.33 * duck[:, None])

    print("Syncing Hollywood SFX hits...")
    sfx = np.zeros((total_samples, 2), dtype=np.float32)
    put(sfx, sfx_boom(1.3, 160, 28), 0.0, 0.70)
    put(sfx, sfx_stamp_slam(), m["k1_hook"]["speech_start"] + 4.4, 0.60)
    put(sfx, sfx_whip(0.32), m["k2_setup"]["start"], 0.52)
    put(sfx, sfx_radar_ping(1040, 0.9), m["k2_setup"]["speech_start"] + 4.4, 0.55)
    put(sfx, sfx_radar_ping(1320, 0.8), m["k2_setup"]["speech_start"] + 5.8, 0.45)

    # K=1 → K=3 → K=5 flip hits!
    k3_span = k3["speech_end"] - k3["speech_start"]
    put(sfx, sfx_riser(0.85), k3["start"] - 0.65, 0.42)
    put(sfx, sfx_stamp_slam(), k3["speech_start"] + k3_span * 0.22, 0.66)       # K=1 RED
    put(sfx, sfx_flip_chime(659.25, 0.6), k3["speech_start"] + k3_span * 0.48, 0.56)  # K=3 FLIP BLUE
    put(sfx, sfx_boom(1.4, 150, 30), k3["speech_start"] + k3_span * 0.72, 0.72)       # K=5 FLIP BACK RED
    put(sfx, sfx_stamp_slam(), k3["speech_start"] + k3_span * 0.73, 0.62)

    put(sfx, sfx_whip(0.32), m["k4_secret"]["start"], 0.54)
    put(sfx, sfx_stamp_slam(), m["k4_secret"]["speech_start"] + 1.6, 0.58)
    put(sfx, sfx_boom(1.1, 130, 32), m["k4_secret"]["speech_start"] + 7.4, 0.55)

    put(sfx, sfx_whip(0.32), m["k5_realworld"]["start"], 0.52)
    put(sfx, sfx_flip_chime(587.33, 0.9), m["k5_realworld"]["speech_start"] + 3.4, 0.48)
    put(sfx, sfx_boom(1.5, 125, 28), m["k5_realworld"]["speech_end"] - 2.3, 0.62)

    pre = voice * 0.98 + music + sfx * 0.64
    pk = float(np.max(np.abs(pre)))
    if pk > 0.96:
        pre *= 0.96 / pk

    raw_wav = AUDIO_DIR / "premix_knn.wav"
    master_wav = AUDIO_DIR / "final_master_knn.wav"
    save_wav(raw_wav, pre)
    run_ffmpeg(["-i", str(raw_wav), "-af", "loudnorm=I=-13.5:TP=-1.0:LRA=9,aresample=48000", "-ac", "2", "-ar", str(SR), "-c:a", "pcm_s16le", str(master_wav)])

    tl = {
        "title": "K-Nearest Neighbors (Instagram Reel)",
        "voice_profile": profile["profile_name"],
        "voice_id": voice_id,
        "width": 1080, "height": 1920, "fps": FPS,
        "total_duration": total_dur, "total_frames": total_frames,
        "output_filename": "AI_With_Sanket_KNN_Instagram.mp4",
        "scenes": tl_scenes,
    }
    tl_p = AUDIO_DIR / "timeline_knn.json"
    tl_p.write_text(json.dumps(tl, indent=2, ensure_ascii=False), encoding="utf-8")
    print(f"Saved: {master_wav}")
    print(f"Saved: {tl_p}")


if __name__ == "__main__":
    asyncio.run(main())
