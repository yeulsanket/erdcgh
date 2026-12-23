"""
AI WITH SANKET — Original Futuristic Electronic Music & SFX Synthesizer
Produces 48 kHz stereo studio-grade background score and frame-accurate SFX cues
in pure NumPy (zero copyright issues, identical brand sound signature every video).
"""
import math
import wave
from pathlib import Path
import numpy as np

SR = 48000


def _soft_clip(x: np.ndarray, drive: float = 1.2) -> np.ndarray:
    return np.tanh(x * drive) / np.tanh(drive)


def _envelope(n: int, attack_s: float, release_s: float) -> np.ndarray:
    env = np.ones(n, dtype=np.float32)
    a = max(1, int(attack_s * SR))
    r = max(1, int(release_s * SR))
    if a < n:
        env[:a] = np.linspace(0.0, 1.0, a, dtype=np.float32)
    if r < n:
        env[-r:] = np.linspace(1.0, 0.0, r, dtype=np.float32)
    return env


def _one_pole_lowpass(x: np.ndarray, cutoff_hz: float) -> np.ndarray:
    # Fast vectorized-approx lowpass using exponential smoothing via FFT for speed & crispness
    n = len(x)
    freqs = np.fft.rfftfreq(n, 1.0 / SR)
    h = 1.0 / np.sqrt(1.0 + (freqs / cutoff_hz) ** 4)
    return np.fft.irfft(np.fft.rfft(x) * h, n=n).astype(np.float32)


def _one_pole_highpass(x: np.ndarray, cutoff_hz: float) -> np.ndarray:
    n = len(x)
    freqs = np.fft.rfftfreq(n, 1.0 / SR)
    h = 1.0 - 1.0 / np.sqrt(1.0 + (freqs / cutoff_hz) ** 4)
    return np.fft.irfft(np.fft.rfft(x) * h, n=n).astype(np.float32)


def midi_to_hz(m: float) -> float:
    return 440.0 * (2.0 ** ((m - 69.0) / 12.0))


def generate_music_bed(duration_s: float, bpm: float = 112.0) -> np.ndarray:
    """
    Signature AI WITH SANKET futuristic tech bed:
    D minor / Dorian ambient pads, warm pulsing sub-bass, subtle crystalline tech arp,
    soft cinematic kick & crisp quiet hi-hats. Designed to sit cleanly under voice.
    """
    n = int(math.ceil(duration_s * SR))
    t = np.arange(n, dtype=np.float32) / SR
    beat_s = 60.0 / bpm
    bar_s = beat_s * 4.0

    # Chord progression in D minor (4 bars cycling): Dm9 -> Bbmaj7 -> Fadd9 -> Csus4/C
    chords = [
        [50, 57, 60, 64],  # Dm9-ish
        [46, 53, 57, 62],  # Bbmaj9
        [41, 48, 52, 57],  # Fmaj7
        [48, 55, 59, 62],  # Cmaj9/G-ish dreamy tech
    ]
    roots = [38, 34, 41, 36]  # D2, Bb1, F2, C2

    pad_l = np.zeros(n, dtype=np.float32)
    pad_r = np.zeros(n, dtype=np.float32)
    bass = np.zeros(n, dtype=np.float32)
    arp_l = np.zeros(n, dtype=np.float32)
    arp_r = np.zeros(n, dtype=np.float32)

    num_bars = int(math.ceil(duration_s / bar_s))
    rng = np.random.default_rng(42)

    for b in range(num_bars):
        ci = b % len(chords)
        s0 = int(b * bar_s * SR)
        s1 = min(n, int((b + 1) * bar_s * SR))
        if s1 <= s0:
            continue
        seg_n = s1 - s0
        ts = np.arange(seg_n, dtype=np.float32) / SR
        c_env = _envelope(seg_n, 0.25, 0.30)

        # Warm detuned stereo pad
        for idx, note in enumerate(chords[ci]):
            f = midi_to_hz(note)
            det = (-0.0035 if idx % 2 == 0 else 0.0035)
            wave_l = np.sin(2 * np.pi * f * (1 - det) * ts) + 0.25 * np.sin(2 * np.pi * f * 2 * ts)
            wave_r = np.sin(2 * np.pi * f * (1 + det) * ts) + 0.25 * np.sin(2 * np.pi * f * 2 * ts + 0.4)
            pad_l[s0:s1] += wave_l * c_env * 0.055
            pad_r[s0:s1] += wave_r * c_env * 0.055

        # Subtle pulsing sub-bass (8th-note gentle pump)
        f_root = midi_to_hz(roots[ci])
        pulse = 0.55 + 0.45 * np.power(0.5 + 0.5 * np.sin(2 * np.pi * (bpm / 60.0) * ts - np.pi / 2), 1.6)
        b_wave = (np.sin(2 * np.pi * f_root * ts) + 0.3 * np.sin(2 * np.pi * f_root * 2 * ts)) * pulse * c_env
        bass[s0:s1] += b_wave * 0.22

        # Crystalline tech arpeggio (16th/8th sparkle, gentle volume)
        step_s = beat_s / 2.0
        arp_notes = chords[ci] + [chords[ci][1] + 12, chords[ci][2] + 12]
        for step in range(8):
            a0 = s0 + int(step * step_s * SR)
            a_len = int(step_s * 1.15 * SR)
            a1 = min(n, a0 + a_len)
            if a0 >= n or a1 <= a0:
                continue
            ta = np.arange(a1 - a0, dtype=np.float32) / SR
            note = arp_notes[(step + b) % len(arp_notes)] + 12
            fa = midi_to_hz(note)
            a_env = np.exp(-ta * 6.5) * np.minimum(1.0, ta / 0.008)
            tone = (np.sin(2 * np.pi * fa * ta) + 0.22 * np.sin(2 * np.pi * fa * 2.0 * ta)) * a_env
            pan = 0.32 + 0.36 * (0.5 + 0.5 * math.sin(step * 1.3))
            arp_l[a0:a1] += tone * 0.055 * (1.0 - pan)
            arp_r[a0:a1] += tone * 0.055 * pan

    # Subtle electronic kick + quiet hi-hat groove (skip first 0.5s, fade out last 2.0s)
    kick = np.zeros(n, dtype=np.float32)
    hat = np.zeros(n, dtype=np.float32)
    num_beats = int(math.ceil(duration_s / beat_s))
    for k in range(num_beats):
        kt = k * beat_s
        if kt < 0.4 or kt > duration_s - 2.2:
            continue
        if k % 2 == 0:  # soft four-on-two heartbeat
            k0 = int(kt * SR)
            klen = int(0.22 * SR)
            k1 = min(n, k0 + klen)
            if k1 > k0:
                tk = np.arange(k1 - k0, dtype=np.float32) / SR
                f_inst = 46.0 + 78.0 * np.exp(-tk * 26.0)
                ph = 2 * np.pi * np.cumsum(f_inst) / SR
                kick[k0:k1] += np.sin(ph) * np.exp(-tk * 13.0) * 0.20
        # offbeat soft hat
        ht = kt + beat_s * 0.5
        if 1.0 < ht < duration_s - 2.2:
            h0 = int(ht * SR)
            hlen = int(0.045 * SR)
            h1 = min(n, h0 + hlen)
            if h1 > h0:
                th = np.arange(h1 - h0, dtype=np.float32) / SR
                noise = rng.standard_normal(h1 - h0).astype(np.float32)
                hat[h0:h1] += noise * np.exp(-th * 65.0) * 0.045

    pad_l = _one_pole_lowpass(pad_l, 1550.0)
    pad_r = _one_pole_lowpass(pad_r, 1550.0)
    bass = _one_pole_lowpass(bass, 220.0)
    hat = _one_pole_highpass(hat, 5500.0)

    # Energy arc: gentle lift around middle, warm resolve at end
    arc = np.ones(n, dtype=np.float32)
    intro = min(n, int(1.6 * SR))
    outro = min(n, int(2.6 * SR))
    arc[:intro] = np.linspace(0.35, 1.0, intro, dtype=np.float32)
    arc[-outro:] = np.linspace(1.0, 0.0, outro, dtype=np.float32)

    mix_l = (pad_l + arp_l + bass * 0.85 + kick * 0.85 + hat * 0.7) * arc
    mix_r = (pad_r + arp_r + bass * 0.85 + kick * 0.85 + hat * 0.9) * arc
    return np.stack([mix_l, mix_r], axis=1)


# ---- SFX LIBRARY ----

def sfx_whoosh(dur: float = 0.38, freq_start: float = 280.0, freq_end: float = 1600.0) -> np.ndarray:
    rng = np.random.default_rng(7)
    n = int(dur * SR)
    t = np.arange(n, dtype=np.float32) / SR
    noise = rng.standard_normal(n).astype(np.float32)
    # swept resonant feel using sine-modulated band blend
    low = _one_pole_lowpass(noise, freq_start)
    high = _one_pole_lowpass(_one_pole_highpass(noise, freq_start * 1.4), freq_end)
    pos = t / dur
    env = np.sin(np.pi * pos) ** 1.6
    sig = (low * (1.0 - pos) + high * pos) * env * 0.55
    pan = np.linspace(0.25, 0.75, n, dtype=np.float32)
    return np.stack([sig * (1.0 - pan * 0.6), sig * (0.4 + pan * 0.6)], axis=1)


def sfx_impact_boom(dur: float = 0.65, pitch_hi: float = 120.0, pitch_lo: float = 34.0) -> np.ndarray:
    rng = np.random.default_rng(11)
    n = int(dur * SR)
    t = np.arange(n, dtype=np.float32) / SR
    f = pitch_lo + (pitch_hi - pitch_lo) * np.exp(-t * 14.0)
    ph = 2 * np.pi * np.cumsum(f) / SR
    body = np.sin(ph) * np.exp(-t * 5.2) * 0.75
    click = _one_pole_lowpass(rng.standard_normal(n).astype(np.float32), 2400.0) * np.exp(-t * 32.0) * 0.28
    sig = _soft_clip(body + click, 1.4)
    return np.stack([sig, sig], axis=1)


def sfx_crash_glitch(dur: float = 0.55) -> np.ndarray:
    rng = np.random.default_rng(23)
    n = int(dur * SR)
    t = np.arange(n, dtype=np.float32) / SR
    thud = sfx_impact_boom(dur, 150.0, 42.0)[:, 0] * 0.65
    buzz = (np.sign(np.sin(2 * np.pi * (145.0 - 95.0 * t / dur) * t)) * 0.14
            + _one_pole_lowpass(rng.standard_normal(n).astype(np.float32), 3600.0) * 0.22) * np.exp(-t * 8.5)
    sig = _soft_clip(thud + buzz, 1.6)
    return np.stack([sig * 0.96, sig], axis=1)


def sfx_digital_pop(freq: float = 680.0, dur: float = 0.12) -> np.ndarray:
    n = int(dur * SR)
    t = np.arange(n, dtype=np.float32) / SR
    f = freq * (1.0 + 0.35 * np.exp(-t * 45.0))
    ph = 2 * np.pi * np.cumsum(f) / SR
    sig = np.sin(ph) * np.exp(-t * 28.0) * np.minimum(1.0, t / 0.004) * 0.38
    return np.stack([sig, sig], axis=1)


def sfx_error_buzz(dur: float = 0.36) -> np.ndarray:
    n = int(dur * SR)
    t = np.arange(n, dtype=np.float32) / SR
    env = _envelope(n, 0.01, 0.06)
    # Double low tech buzz
    gate = ((t < 0.15) | (t > 0.19)).astype(np.float32)
    sig = (np.sin(2 * np.pi * 175.0 * t) + 0.55 * np.sin(2 * np.pi * 233.0 * t)) * env * gate * 0.22
    sig = _one_pole_lowpass(sig, 1400.0)
    return np.stack([sig, sig], axis=1)


def sfx_success_chime(dur: float = 0.72) -> np.ndarray:
    n = int(dur * SR)
    t = np.arange(n, dtype=np.float32) / SR
    sig = np.zeros(n, dtype=np.float32)
    notes = [(0.0, 587.33), (0.09, 739.99), (0.18, 880.0), (0.27, 1174.66)]  # D major lift
    for delay, f in notes:
        s0 = int(delay * SR)
        if s0 >= n:
            continue
        tn = t[:n - s0]
        tone = (np.sin(2 * np.pi * f * tn) + 0.25 * np.sin(2 * np.pi * f * 2 * tn)) * np.exp(-tn * 5.8) * np.minimum(1.0, tn / 0.006)
        sig[s0:] += tone * 0.20
    return np.stack([sig * 0.95, sig], axis=1)


def sfx_switch_flip(dur: float = 0.24) -> np.ndarray:
    n = int(dur * SR)
    t = np.arange(n, dtype=np.float32) / SR
    f = 420.0 + 780.0 * (t / dur)
    ph = 2 * np.pi * np.cumsum(f) / SR
    sweep = np.sin(ph) * np.exp(-t * 14.0) * 0.28
    click = sfx_digital_pop(1200.0, 0.07)[:, 0] * 0.8
    sig = sweep.copy()
    sig[:len(click)] += click
    return np.stack([sig, sig], axis=1)


def sfx_riser(dur: float = 0.95) -> np.ndarray:
    rng = np.random.default_rng(31)
    n = int(dur * SR)
    t = np.arange(n, dtype=np.float32) / SR
    pos = t / dur
    f = 110.0 * (2.0 ** (pos * 2.6))
    ph = 2 * np.pi * np.cumsum(f) / SR
    tone = np.sin(ph) * (pos ** 1.8) * 0.18
    shimmer = _one_pole_highpass(rng.standard_normal(n).astype(np.float32), 2400.0) * (pos ** 2.4) * 0.12
    env = _envelope(n, 0.05, 0.04)
    sig = (tone + shimmer) * env
    return np.stack([sig, sig], axis=1)


def sfx_notification_ping(dur: float = 0.45) -> np.ndarray:
    n = int(dur * SR)
    t = np.arange(n, dtype=np.float32) / SR
    sig = (np.sin(2 * np.pi * 1046.5 * t) * 0.65 + np.sin(2 * np.pi * 1567.98 * t) * 0.35) * np.exp(-t * 7.5) * np.minimum(1.0, t / 0.005) * 0.30
    return np.stack([sig, sig], axis=1)


def overlay(canvas: np.ndarray, clip: np.ndarray, time_s: float, gain: float = 1.0) -> None:
    s0 = max(0, int(time_s * SR))
    if s0 >= len(canvas):
        return
    s1 = min(len(canvas), s0 + len(clip))
    canvas[s0:s1] += clip[:s1 - s0] * gain


def save_wav_stereo(path: Path, data: np.ndarray) -> None:
    data = np.clip(data, -0.99, 0.99)
    pcm = (data * 32767.0).astype(np.int16)
    with wave.open(str(path), "wb") as wf:
        wf.setnchannels(2)
        wf.setsampwidth(2)
        wf.setframerate(SR)
        wf.writeframes(pcm.tobytes())
