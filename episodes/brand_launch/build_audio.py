"""
AI WITH SANKET — Brand Launch Video Audio & Timeline Builder
Reuses the locked AI_WITH_SANKET_MASTER_VOICE (en-IN-PrabhatNeural) and
signature D-minor futuristic synth score + frame-accurate SFX cues.
"""
import asyncio
import json
import math
import subprocess
import sys
import wave
from pathlib import Path

import edge_tts
import imageio_ffmpeg
import numpy as np

ROOT = Path(__file__).resolve().parent.parent.parent
sys.path.insert(0, str(ROOT / "src"))

from music_sfx import (
    SR,
    generate_music_bed,
    overlay,
    save_wav_stereo,
    sfx_digital_pop,
    sfx_impact_boom,
    sfx_notification_ping,
    sfx_riser,
    sfx_success_chime,
    sfx_switch_flip,
    sfx_whoosh,
)

VOICE_PROFILE_PATH = ROOT / "assets" / "voice_profile" / "AI_WITH_SANKET_MASTER_VOICE.json"
WORK_DIR = Path(__file__).resolve().parent
AUDIO_DIR = WORK_DIR / "audio"
FFMPEG = imageio_ffmpeg.get_ffmpeg_exe()
FPS = 30

# Slightly calmer cinematic keynote cadence while keeping Sanket's exact locked voice ID & EQ chain
SCENES = [
    {
        "id": "s1_hook",
        "text": "Most people learn AI from walls of equations, and forget everything the next day. What if you could actually watch every algorithm think?",
        "pad_before": 0.45,
        "pad_after": 0.55,
    },
    {
        "id": "s2_reveal",
        "text": "Introducing AI with Sanket. The interactive visual lab built to make Machine Learning and Deep Learning click, permanently.",
        "pad_before": 0.25,
        "pad_after": 0.55,
    },
    {
        "id": "s3_universe",
        "text": "Nineteen core algorithms. From Linear Regression and Random Forests, all the way to CNNs, LSTMs, Transformers, and GANs.",
        "pad_before": 0.22,
        "pad_after": 0.45,
    },
    {
        "id": "s4_ml",
        "text": "Drag points live. Watch residual errors shrink in real time. Tweak kernels, centroids, and tree depth, and see the math bend right in front of you.",
        "pad_before": 0.22,
        "pad_after": 0.45,
    },
    {
        "id": "s5_dl",
        "text": "Train neural networks directly in your browser. Race Adam against SGD across loss landscapes. And watch Transformer self-attention connect every single word.",
        "pad_before": 0.22,
        "pad_after": 0.50,
    },
    {
        "id": "s6_stack",
        "text": "Every lab pairs visual intuition with real KaTeX equations, clean from-scratch Python code, and mastery tracking, running instantly with zero setup.",
        "pad_before": 0.22,
        "pad_after": 0.50,
    },
    {
        "id": "s7_finale",
        "text": "Stop memorizing AI. Start seeing it. Welcome to AI with Sanket. Launch the visual lab today.",
        "pad_before": 0.25,
        "pad_after": 1.65,
    },
]


def load_wav_mono(path: Path) -> np.ndarray:
    with wave.open(str(path), "rb") as wf:
        frames = wf.readframes(wf.getnframes())
        data = np.frombuffer(frames, dtype=np.int16).astype(np.float32) / 32768.0
        if wf.getnchannels() == 2:
            data = data.reshape(-1, 2).mean(axis=1)
        return data


async def synth_scene(scene_id: str, text: str, voice_id: str, rate: str, pitch: str, out_mp3: Path) -> None:
    if out_mp3.exists() and out_mp3.stat().st_size > 2000:
        print(f"    (cached {out_mp3.name})")
        return
    last_err = None
    for attempt in range(4):
        try:
            comm = edge_tts.Communicate(text=text, voice=voice_id, rate=rate, pitch=pitch)
            await comm.save(str(out_mp3))
            if out_mp3.exists() and out_mp3.stat().st_size > 2000:
                return
        except Exception as e:
            last_err = e
            print(f"    retry {attempt + 1}/4 for {scene_id}: {type(e).__name__}")
            await asyncio.sleep(2.0 * (attempt + 1))
    raise RuntimeError(f"Failed TTS for {scene_id}: {last_err}")


def process_voice(raw_mp3: Path, proc_wav: Path, ffmpeg_chain: str) -> float:
    cmd = [
        FFMPEG, "-y", "-hide_banner", "-loglevel", "error",
        "-i", str(raw_mp3),
        "-af", f"{ffmpeg_chain},silenceremove=start_periods=1:start_threshold=-45dB",
        "-ar", str(SR), "-ac", "1", "-c:a", "pcm_s16le",
        str(proc_wav),
    ]
    res = subprocess.run(cmd, capture_output=True, text=True)
    if res.returncode != 0:
        raise RuntimeError(f"FFmpeg voice proc failed: {res.stderr}")
    with wave.open(str(proc_wav), "rb") as wf:
        return wf.getnframes() / float(wf.getframerate())


def build_all() -> None:
    AUDIO_DIR.mkdir(parents=True, exist_ok=True)
    profile = json.loads(VOICE_PROFILE_PATH.read_text(encoding="utf-8"))
    voice_id = profile["voice_id"]
    rate = "+10%"  # Crisp confident keynote launch pacing
    pitch = profile["prosody"]["pitch"]
    chain = profile["ffmpeg_voice_chain"]

    print(f"Using locked voice: {voice_id} (rate={rate}, pitch={pitch})")

    async def _run_tts():
        for sc in SCENES:
            out_mp3 = AUDIO_DIR / f"{sc['id']}_raw.mp3"
            print(f"  TTS: {sc['id']}")
            await synth_scene(sc["id"], sc["text"], voice_id, rate, pitch, out_mp3)

    asyncio.run(_run_tts())

    timeline_scenes = []
    cur_t = 0.0
    voice_clips = []

    for sc in SCENES:
        raw_mp3 = AUDIO_DIR / f"{sc['id']}_raw.mp3"
        proc_wav = AUDIO_DIR / f"{sc['id']}_proc.wav"
        dur = process_voice(raw_mp3, proc_wav, chain)
        start = cur_t
        v_start = start + sc["pad_before"]
        end = v_start + dur + sc["pad_after"]
        timeline_scenes.append({
            "id": sc["id"],
            "start": round(start, 4),
            "voice_start": round(v_start, 4),
            "voice_dur": round(dur, 4),
            "end": round(end, 4),
            "text": sc["text"],
        })
        voice_clips.append((v_start, proc_wav))
        print(f"  Scene {sc['id']}: {start:.2f}s -> {end:.2f}s (voice {dur:.2f}s)")
        cur_t = end

    total_dur = cur_t
    total_frames = int(math.ceil(total_dur * FPS))
    n_samples = int(math.ceil(total_dur * SR))

    # Build narration stereo track
    narration = np.zeros((n_samples, 2), dtype=np.float32)
    env_voice = np.zeros(n_samples, dtype=np.float32)
    for v_start, wav_p in voice_clips:
        mono = load_wav_mono(wav_p)
        s0 = int(v_start * SR)
        s1 = min(n_samples, s0 + len(mono))
        seg = mono[: s1 - s0]
        narration[s0:s1, 0] += seg
        narration[s0:s1, 1] += seg
        env_voice[s0:s1] = np.maximum(env_voice[s0:s1], np.abs(seg))

    # Signature cinematic D-minor electronic soundtrack (slightly higher energy 116 BPM for brand launch!)
    music = generate_music_bed(total_dur, bpm=116.0)

    # Smooth sidechain ducking envelope so music lifts dramatically during transitions/outro and sits cleanly under speech
    win = int(0.18 * SR)
    kernel = np.ones(win, dtype=np.float32) / win
    smooth_v = np.convolve(np.clip(env_voice * 6.5, 0.0, 1.0), kernel, mode="same")
    duck = 0.62 - 0.42 * np.clip(smooth_v, 0.0, 1.0)
    music *= duck[:, None]

    # Frame-accurate cinematic SFX choreography
    sfx = np.zeros((n_samples, 2), dtype=np.float32)
    sc_map = {s["id"]: s for s in timeline_scenes}

    # S1 Hook: deep opening boom + riser into Brand Reveal!
    overlay(sfx, sfx_impact_boom(0.95, 110.0, 32.0), 0.05, 0.65)
    overlay(sfx, sfx_riser(1.35), max(0.0, sc_map["s2_reveal"]["start"] - 1.25), 0.72)

    # S2 Reveal: monumental boom + crystalline chord chime + shimmer
    overlay(sfx, sfx_impact_boom(0.85, 145.0, 34.0), sc_map["s2_reveal"]["start"], 0.85)
    overlay(sfx, sfx_success_chime(1.0), sc_map["s2_reveal"]["start"] + 0.14, 0.68)
    overlay(sfx, sfx_notification_ping(0.55), sc_map["s2_reveal"]["start"] + 0.65, 0.35)

    # S3 Universe: crisp whoosh + cascade of digital pops as 19 cards sweep
    overlay(sfx, sfx_whoosh(0.45, 260, 1800), sc_map["s3_universe"]["start"] - 0.12, 0.6)
    for k in range(6):
        overlay(sfx, sfx_digital_pop(540 + k * 95, 0.11), sc_map["s3_universe"]["start"] + 0.35 + k * 0.22, 0.28)

    # S4 ML live demos
    overlay(sfx, sfx_whoosh(0.42, 300, 1900), sc_map["s4_ml"]["start"] - 0.12, 0.58)
    overlay(sfx, sfx_switch_flip(0.24), sc_map["s4_ml"]["start"] + 0.5, 0.36)
    overlay(sfx, sfx_digital_pop(840, 0.12), sc_map["s4_ml"]["start"] + 2.4, 0.32)

    # S5 DL & Transformers
    overlay(sfx, sfx_whoosh(0.44, 340, 2200), sc_map["s5_dl"]["start"] - 0.12, 0.6)
    overlay(sfx, sfx_notification_ping(0.48), sc_map["s5_dl"]["start"] + 0.65, 0.34)
    overlay(sfx, sfx_switch_flip(0.24), sc_map["s5_dl"]["start"] + 3.0, 0.32)
    overlay(sfx, sfx_digital_pop(960, 0.12), sc_map["s5_dl"]["start"] + 4.8, 0.34)

    # S6 Complete Depth Stack (4 staggered pillar pops)
    overlay(sfx, sfx_whoosh(0.40, 280, 1750), sc_map["s6_stack"]["start"] - 0.12, 0.55)
    for k in range(4):
        overlay(sfx, sfx_digital_pop(620 + k * 115, 0.13), sc_map["s6_stack"]["start"] + 0.32 + k * 0.42, 0.35)

    # S7 Finale: swell riser -> big launch boom + triumphant D-major chime!
    overlay(sfx, sfx_riser(1.15), max(0.0, sc_map["s7_finale"]["start"] - 1.05), 0.72)
    overlay(sfx, sfx_impact_boom(1.05, 138.0, 30.0), sc_map["s7_finale"]["start"], 0.88)
    overlay(sfx, sfx_success_chime(1.2), sc_map["s7_finale"]["start"] + 0.25, 0.75)
    overlay(sfx, sfx_success_chime(1.4), sc_map["s7_finale"]["end"] - 1.55, 0.55)

    # Mix & master normalize via FFmpeg loudnorm (-14 LUFS broadcast target)
    premix = narration * 0.94 + music * 0.88 + sfx * 0.82
    peak = float(np.max(np.abs(premix)))
    if peak > 0.96:
        premix *= 0.96 / peak

    premix_wav = AUDIO_DIR / "premix_48k.wav"
    final_wav = AUDIO_DIR / "final_master_audio.wav"
    save_wav_stereo(premix_wav, premix)

    norm_cmd = [
        FFMPEG, "-y", "-hide_banner", "-loglevel", "error",
        "-i", str(premix_wav),
        "-af", "loudnorm=I=-14:TP=-1.0:LRA=8",
        "-ar", str(SR), "-ac", "2", "-c:a", "pcm_s16le",
        str(final_wav),
    ]
    res = subprocess.run(norm_cmd, capture_output=True, text=True)
    if res.returncode != 0:
        raise RuntimeError(f"Final loudnorm failed: {res.stderr}")

    timeline = {
        "meta": {
            "title": "AI with Sanket — Brand Launch",
            "output_filename": "AI_With_Sanket_Brand_Launch.mp4",
            "width": 1920,
            "height": 1080,
            "voice_id": voice_id,
        },
        "fps": FPS,
        "total_duration": round(total_dur, 4),
        "total_frames": total_frames,
        "scenes": timeline_scenes,
    }
    tl_path = AUDIO_DIR / "timeline.json"
    tl_path.write_text(json.dumps(timeline, indent=2), encoding="utf-8")
    print(f"\nAudio DONE! Total duration: {total_dur:.2f}s ({total_frames} frames @ {FPS}fps)")
    print(f"Saved: {final_wav} & {tl_path}")


if __name__ == "__main__":
    build_all()
