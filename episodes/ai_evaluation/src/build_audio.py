"""
AI WITH SANKET — Episode 2 Audio Synthesis, Score & SFX Mixer
Strictly reuses root locked assets/voice_profile/AI_WITH_SANKET_MASTER_VOICE.json
and shared src/music_sfx.py electronic sound signature!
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

EP_ROOT = Path(__file__).resolve().parent.parent
PROJECT_ROOT = EP_ROOT.parent.parent
sys.path.insert(0, str(PROJECT_ROOT / "src"))
import music_sfx as ms
sys.path.insert(0, str(EP_ROOT / "src"))
from script_data import SCENES, VIDEO_META

VOICE_PROFILE_PATH = PROJECT_ROOT / "assets" / "voice_profile" / "AI_WITH_SANKET_MASTER_VOICE.json"
AUDIO_DIR = EP_ROOT / "assets" / "audio"
AUDIO_DIR.mkdir(parents=True, exist_ok=True)
FFMPEG = imageio_ffmpeg.get_ffmpeg_exe()
SR = ms.SR


def load_wav_stereo(path: Path) -> np.ndarray:
    with wave.open(str(path), "rb") as wf:
        ch = wf.getnchannels()
        raw = wf.readframes(wf.getnframes())
    data = np.frombuffer(raw, dtype=np.int16).astype(np.float32) / 32768.0
    if ch == 1:
        return np.stack([data, data], axis=1)
    return data.reshape(-1, ch)[:, :2]


def run_ffmpeg(args: list[str]) -> None:
    cmd = [FFMPEG, "-y", "-hide_banner", "-loglevel", "error"] + args
    res = subprocess.run(cmd, capture_output=True, text=True)
    if res.returncode != 0:
        raise RuntimeError(f"FFmpeg failed: {res.stderr}")


async def synth_scene(scene: dict, profile: dict) -> tuple[Path, list[dict]]:
    raw_mp3 = AUDIO_DIR / f"{scene['id']}_raw.mp3"
    comm = edge_tts.Communicate(
        scene["tts_text"],
        voice=profile["voice_id"],
        rate=profile["prosody"]["rate"],
        pitch=profile["prosody"]["pitch"],
        volume=profile["prosody"]["volume"],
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


def map_chunks(display_chunks: list[str], words: list[dict], speech_dur: float, scene_start: float) -> list[dict]:
    if not words:
        w_start, w_end = 0.0, speech_dur
    else:
        w_start = max(0.0, words[0]["start"] - 0.04)
        w_end = min(speech_dur, words[-1]["end"] + 0.08)

    def wt(ch: str) -> float:
        c = ch.replace("*", "")
        w = max(1.0, len(c))
        if "!" in c or "?" in c or "..." in c:
            w += 5.5
        elif "—" in c or "." in c or "," in c:
            w += 3.0
        return w

    weights = [wt(c) for c in display_chunks]
    tot = sum(weights)
    span = max(0.2, w_end - w_start)
    out = []
    cur = w_start
    for idx, (ch, w) in enumerate(zip(display_chunks, weights)):
        dur = span * (w / tot)
        c_end = w_end if idx == len(display_chunks) - 1 else cur + dur
        out.append({"text": ch, "start": round(scene_start + cur, 3), "end": round(scene_start + c_end, 3)})
        cur = c_end
    return out


async def main() -> None:
    profile = json.loads(VOICE_PROFILE_PATH.read_text(encoding="utf-8"))
    print(f"Reusing locked voice profile: {profile['profile_name']} ({profile['voice_id']} {profile['prosody']})")
    voice_chain = profile["ffmpeg_voice_chain"]

    cursor = 0.28
    timeline_scenes = []
    voice_segments = []

    for i, sc in enumerate(SCENES):
        raw_mp3, words = await synth_scene(sc, profile)
        proc_wav = AUDIO_DIR / f"{sc['id']}_proc.wav"
        run_ffmpeg([
            "-i", str(raw_mp3),
            "-af", f"{voice_chain},aresample={SR}",
            "-ac", "2", "-ar", str(SR),
            "-c:a", "pcm_s16le",
            str(proc_wav),
        ])
        arr = load_wav_stereo(proc_wav)
        energy = np.max(np.abs(arr), axis=1)
        nz = np.where(energy > 0.008)[0]
        if len(nz) > 0:
            end_idx = min(len(arr), nz[-1] + int(0.08 * SR))
            start_idx = max(0, nz[0] - int(0.03 * SR))
            arr = arr[start_idx:end_idx]
            shift = start_idx / SR
            for w in words:
                w["start"] = max(0.0, w["start"] - shift)
                w["end"] = max(w["start"] + 0.04, w["end"] - shift)

        dur_s = len(arr) / SR
        st = cursor
        en = cursor + dur_s + sc["pause_after_s"]
        chunks = map_chunks(sc["display_chunks"], words, dur_s, st)
        timeline_scenes.append({
            "id": sc["id"],
            "act": sc["act"],
            "start": round(st if i > 0 else 0.0, 3),
            "speech_start": round(st, 3),
            "speech_end": round(st + dur_s, 3),
            "end": round(en, 3),
            "duration": round(en - (st if i > 0 else 0.0), 3),
            "pause_after_s": sc["pause_after_s"],
            "chunks": chunks,
            "word_count": len(words),
        })
        voice_segments.append((st, arr))
        print(f"  [{sc['id']}] speech={dur_s:.2f}s  scene=[{st:.2f} -> {en:.2f}]  words={len(words)}")
        cursor = en

    total_duration = round(cursor, 3)
    print(f"\nTOTAL DURATION: {total_duration:.2f}s ({total_duration/60:.2f} min)")

    total_samples = int(math.ceil(total_duration * SR))
    voice_track = np.zeros((total_samples, 2), dtype=np.float32)
    for st, arr in voice_segments:
        s0 = int(st * SR)
        s1 = min(total_samples, s0 + len(arr))
        voice_track[s0:s1] += arr[:s1 - s0]

    # 30fps RMS envelope for audio-reactive UI
    fps = VIDEO_META["fps"]
    hop = int(SR / fps)
    n_frames = int(math.ceil(total_duration * fps))
    rms_env = []
    for f in range(n_frames):
        s0 = f * hop
        s1 = min(total_samples, s0 + hop)
        val = float(np.sqrt(np.mean(voice_track[s0:s1] ** 2))) if s1 > s0 else 0.0
        rms_env.append(round(min(1.0, val * 5.2), 3))

    # Smooth sidechain ducking
    block = int(0.05 * SR)
    n_blk = int(math.ceil(total_samples / block))
    speech_env = np.zeros(n_blk, dtype=np.float32)
    for b in range(n_blk):
        seg = voice_track[b * block:min(total_samples, (b + 1) * block)]
        speech_env[b] = 1.0 if float(np.sqrt(np.mean(seg ** 2))) > 0.025 else 0.0
    smooth = np.zeros_like(speech_env)
    val = 0.0
    for b in range(n_blk):
        t = speech_env[b]
        val += (0.55 if t > val else 0.08) * (t - val)
        smooth[b] = val
    duck = np.interp(
        np.arange(total_samples, dtype=np.float32),
        np.arange(n_blk, dtype=np.float32) * block,
        1.0 - 0.52 * smooth,
    ).astype(np.float32)

    print("Synthesizing futuristic electronic background score (112 BPM)...")
    music = ms.generate_music_bed(total_duration, bpm=112.0) * (0.28 * duck[:, None])

    sfx = np.zeros((total_samples, 2), dtype=np.float32)
    sm = {s["id"]: s for s in timeline_scenes}

    def cue(clip, t_s, gain=0.44):
        ms.overlay(sfx, clip, max(0.0, t_s), gain)

    # S1: Hook + broken bot crash
    s1 = sm["s1_hook"]
    cue(ms.sfx_riser(0.55), 0.0, 0.42)
    cue(ms.sfx_success_chime(0.55), 1.4, 0.25)
    cue(ms.sfx_crash_glitch(0.60), s1["speech_end"] - 1.35, 0.52)

    # S2: Vibe checks lie warning
    s2 = sm["s2_vibe_fail"]
    cue(ms.sfx_whoosh(0.35), s2["start"] - 0.06, 0.36)
    cue(ms.sfx_error_buzz(0.34), s2["start"] + 3.8, 0.34)
    cue(ms.sfx_impact_boom(0.55, 110, 38), s2["speech_end"] - 1.4, 0.38)

    # S3: Enter AI Evaluation Arena!
    s3 = sm["s3_enter_eval"]
    cue(ms.sfx_riser(0.65), s3["start"] - 0.38, 0.36)
    cue(ms.sfx_impact_boom(0.75, 130, 32), s3["start"] + 0.06, 0.46)
    cue(ms.sfx_notification_ping(0.45), s3["start"] + 1.2, 0.32)

    # S4: Golden Dataset cards
    s4 = sm["s4_golden_set"]
    cue(ms.sfx_whoosh(0.34), s4["start"] - 0.05, 0.36)
    cue(ms.sfx_digital_pop(640), s4["start"] + 2.2, 0.28)
    cue(ms.sfx_digital_pop(780), s4["start"] + 4.4, 0.28)
    cue(ms.sfx_digital_pop(920), s4["start"] + 6.4, 0.28)

    # S5: Fast code checks
    s5 = sm["s5_fast_checks"]
    cue(ms.sfx_whoosh(0.34), s5["start"] - 0.05, 0.35)
    for k, fq in enumerate([660, 760, 860, 990]):
        cue(ms.sfx_digital_pop(fq), s5["start"] + 1.6 + k * 0.95, 0.26)
    cue(ms.sfx_success_chime(0.55), s5["speech_end"] - 1.0, 0.30)

    # S6: 3 Core Quality Metrics
    s6 = sm["s6_core_metrics"]
    cue(ms.sfx_whoosh(0.34), s6["start"] - 0.05, 0.36)
    cue(ms.sfx_digital_pop(680), s6["start"] + 2.3, 0.32)
    cue(ms.sfx_digital_pop(840), s6["start"] + 4.6, 0.32)
    cue(ms.sfx_digital_pop(1020), s6["start"] + 7.1, 0.32)

    # S7: LLM-as-a-Judge gavel slam!
    s7 = sm["s7_judge"]
    cue(ms.sfx_whoosh(0.34), s7["start"] - 0.05, 0.36)
    cue(ms.sfx_impact_boom(0.52, 160, 48), s7["start"] + 1.5, 0.42)
    cue(ms.sfx_switch_flip(0.24), s7["start"] + 4.8, 0.34)
    cue(ms.sfx_success_chime(0.65), s7["speech_end"] - 1.2, 0.34)

    # S8: Regression CI/CD green deploy
    s8 = sm["s8_regression"]
    cue(ms.sfx_whoosh(0.34), s8["start"] - 0.05, 0.36)
    cue(ms.sfx_switch_flip(0.22), s8["start"] + 3.2, 0.36)
    cue(ms.sfx_success_chime(0.75), s8["speech_end"] - 1.0, 0.40)

    # S9: Brand Outro signature impact
    s9 = sm["s9_outro"]
    cue(ms.sfx_riser(0.65), s9["start"] - 0.35, 0.34)
    cue(ms.sfx_impact_boom(0.85, 115, 30), s9["start"] + 0.05, 0.44)
    cue(ms.sfx_success_chime(0.85), s9["speech_end"] - 0.9, 0.34)

    premix = voice_track * 0.96 + music + sfx * 0.72
    peak = float(np.max(np.abs(premix)))
    if peak > 0.96:
        premix *= 0.96 / peak

    premix_wav = AUDIO_DIR / "premix_48k.wav"
    ms.save_wav_stereo(premix_wav, premix)

    master_wav = AUDIO_DIR / "final_master_audio.wav"
    run_ffmpeg([
        "-i", str(premix_wav),
        "-af", "loudnorm=I=-14:TP=-1.0:LRA=9,aresample=48000",
        "-ac", "2", "-ar", str(SR),
        "-c:a", "pcm_s16le",
        str(master_wav),
    ])

    timeline = {
        "meta": VIDEO_META,
        "voice_profile": profile["profile_name"],
        "voice_id": profile["voice_id"],
        "total_duration": total_duration,
        "total_frames": n_frames,
        "fps": fps,
        "scenes": timeline_scenes,
        "rms_env": rms_env,
    }
    (AUDIO_DIR / "timeline.json").write_text(json.dumps(timeline, indent=2, ensure_ascii=False), encoding="utf-8")
    print(f"Saved mastered audio: {master_wav}")
    print(f"Saved timeline:       {AUDIO_DIR / 'timeline.json'}")


if __name__ == "__main__":
    asyncio.run(main())
