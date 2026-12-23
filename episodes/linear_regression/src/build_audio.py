"""
AI WITH SANKET — Episode 5 Audio Synthesis (Linear Regression Explained)
Strictly reuses locked root assets/voice_profile/AI_WITH_SANKET_MASTER_VOICE.json
with automatic WebSocket retry + backoff for rock-solid reliability.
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
    return np.stack([data, data], axis=1) if ch == 1 else data.reshape(-1, ch)[:, :2]


def run_ffmpeg(args: list[str]) -> None:
    res = subprocess.run([FFMPEG, "-y", "-hide_banner", "-loglevel", "error"] + args, capture_output=True, text=True)
    if res.returncode != 0:
        raise RuntimeError(res.stderr)


async def synth_scene(scene: dict, profile: dict) -> tuple[Path, list[dict]]:
    raw_mp3 = AUDIO_DIR / f"{scene['id']}_raw.mp3"
    last_err = None
    for attempt in range(5):
        try:
            comm = edge_tts.Communicate(
                scene["tts_text"],
                voice=profile["voice_id"],
                rate=profile["prosody"]["rate"],
                pitch=profile["prosody"]["pitch"],
                volume=profile["prosody"]["volume"],
                boundary="WordBoundary",
            )
            words = []
            buf = bytearray()
            async for ch in comm.stream():
                if ch["type"] == "audio":
                    buf.extend(ch["data"])
                elif ch["type"] == "WordBoundary":
                    words.append({
                        "text": ch["text"],
                        "start": round(ch["offset"] / 1e7, 4),
                        "end": round((ch["offset"] + ch["duration"]) / 1e7, 4),
                    })
            if len(buf) > 1000:
                raw_mp3.write_bytes(bytes(buf))
                await asyncio.sleep(0.35)
                return raw_mp3, words
        except Exception as e:
            last_err = e
            print(f"    retry {attempt+1}/5 for {scene['id']}: {type(e).__name__}", flush=True)
            await asyncio.sleep(1.5 * (attempt + 1))
    raise RuntimeError(f"Failed TTS for {scene['id']}: {last_err}")


def map_chunks(display_chunks: list[str], words: list[dict], speech_dur: float, scene_start: float) -> list[dict]:
    w_start = max(0.0, words[0]["start"] - 0.04) if words else 0.0
    w_end = min(speech_dur, words[-1]["end"] + 0.08) if words else speech_dur
    weights = [max(1.0, len(c.replace("*", ""))) for c in display_chunks]
    tot = sum(weights)
    span = max(0.2, w_end - w_start)
    out, cur = [], w_start
    for idx, (ch, w) in enumerate(zip(display_chunks, weights)):
        dur = span * (w / tot)
        c_end = w_end if idx == len(display_chunks) - 1 else cur + dur
        out.append({"text": ch, "start": round(scene_start + cur, 3), "end": round(scene_start + c_end, 3)})
        cur = c_end
    return out


async def main() -> None:
    profile = json.loads(VOICE_PROFILE_PATH.read_text(encoding="utf-8"))
    print(f"Reusing locked voice profile: {profile['profile_name']} ({profile['voice_id']} {profile['prosody']})")
    vc = profile["ffmpeg_voice_chain"]

    cursor = 0.25
    timeline_scenes, voice_segments = [], []
    for i, sc in enumerate(SCENES):
        raw_mp3, words = await synth_scene(sc, profile)
        proc_wav = AUDIO_DIR / f"{sc['id']}_proc.wav"
        run_ffmpeg(["-i", str(raw_mp3), "-af", f"{vc},aresample={SR}", "-ac", "2", "-ar", str(SR), "-c:a", "pcm_s16le", str(proc_wav)])
        arr = load_wav_stereo(proc_wav)
        nz = np.where(np.max(np.abs(arr), axis=1) > 0.008)[0]
        if len(nz) > 0:
            s_i, e_i = max(0, nz[0] - int(0.03 * SR)), min(len(arr), nz[-1] + int(0.08 * SR))
            arr = arr[s_i:e_i]
            shift = s_i / SR
            for w in words:
                w["start"] = max(0.0, w["start"] - shift)
                w["end"] = max(w["start"] + 0.04, w["end"] - shift)
        dur_s = len(arr) / SR
        st, en = cursor, cursor + dur_s + sc["pause_after_s"]
        timeline_scenes.append({
            "id": sc["id"],
            "act": sc["act"],
            "start": round(st if i > 0 else 0.0, 3),
            "speech_start": round(st, 3),
            "speech_end": round(st + dur_s, 3),
            "end": round(en, 3),
            "duration": round(en - (st if i > 0 else 0.0), 3),
            "chunks": map_chunks(sc["display_chunks"], words, dur_s, st),
        })
        voice_segments.append((st, arr))
        print(f"  [{sc['id']:13s}] speech={dur_s:.2f}s  scene=[{st:.2f} -> {en:.2f}]", flush=True)
        cursor = en

    total_duration = round(cursor, 3)
    print(f"\nTOTAL DURATION: {total_duration:.2f}s ({total_duration/60:.2f} min)")

    total_samples = int(math.ceil(total_duration * SR))
    voice_track = np.zeros((total_samples, 2), dtype=np.float32)
    for st, arr in voice_segments:
        s0 = int(st * SR)
        s1 = min(total_samples, s0 + len(arr))
        voice_track[s0:s1] += arr[:s1 - s0]

    fps = VIDEO_META["fps"]
    hop = int(SR / fps)
    n_frames = int(math.ceil(total_duration * fps))
    rms_env = [round(min(1.0, float(np.sqrt(np.mean(voice_track[f*hop:min(total_samples,(f+1)*hop)]**2))) * 5.2), 3)
               if f*hop < total_samples else 0.0 for f in range(n_frames)]

    block = int(0.05 * SR)
    n_blk = int(math.ceil(total_samples / block))
    speech_env = np.array([1.0 if float(np.sqrt(np.mean(voice_track[b*block:min(total_samples,(b+1)*block)]**2))) > 0.025 else 0.0 for b in range(n_blk)], dtype=np.float32)
    sm = np.zeros_like(speech_env)
    val = 0.0
    for b in range(n_blk):
        t = speech_env[b]
        val += (0.55 if t > val else 0.08) * (t - val)
        sm[b] = val
    duck = np.interp(np.arange(total_samples, dtype=np.float32), np.arange(n_blk, dtype=np.float32) * block, 1.0 - 0.50 * sm).astype(np.float32)

    music = ms.generate_music_bed(total_duration, bpm=116.0) * (0.29 * duck[:, None])
    sfx = np.zeros((total_samples, 2), dtype=np.float32)
    for i, sc in enumerate(timeline_scenes):
        if i == 0:
            ms.overlay(sfx, ms.sfx_riser(0.55), 0.0, 0.42)
            ms.overlay(sfx, ms.sfx_impact_boom(0.60), 0.14, 0.36)
        elif sc["id"] == "s9_outro":
            ms.overlay(sfx, ms.sfx_riser(0.55), sc["start"] - 0.35, 0.34)
            ms.overlay(sfx, ms.sfx_impact_boom(0.80, 115, 30), sc["start"] + 0.04, 0.44)
            ms.overlay(sfx, ms.sfx_success_chime(0.80), sc["speech_end"] - 0.85, 0.34)
        else:
            ms.overlay(sfx, ms.sfx_whoosh(0.28, 340, 1950), max(0.0, sc["start"] - 0.05), 0.35)
            ms.overlay(sfx, ms.sfx_digital_pop(540 + i * 48, 0.12), sc["start"] + 0.16, 0.28)
            if sc["id"] == "s6_predict":
                ms.overlay(sfx, ms.sfx_success_chime(0.65), sc["speech_end"] - 1.1, 0.36)
            elif sc["id"] == "s7_caveats":
                ms.overlay(sfx, ms.sfx_error_buzz(0.32), sc["start"] + 3.2, 0.30)

    premix = voice_track * 0.96 + music + sfx * 0.72
    pk = float(np.max(np.abs(premix)))
    if pk > 0.96:
        premix *= 0.96 / pk
    premix_wav = AUDIO_DIR / "premix_48k.wav"
    ms.save_wav_stereo(premix_wav, premix)
    master_wav = AUDIO_DIR / "final_master_audio.wav"
    run_ffmpeg(["-i", str(premix_wav), "-af", "loudnorm=I=-14:TP=-1.0:LRA=9,aresample=48000", "-ac", "2", "-ar", str(SR), "-c:a", "pcm_s16le", str(master_wav)])

    tl = {
        "meta": VIDEO_META,
        "voice_profile": profile["profile_name"],
        "voice_id": profile["voice_id"],
        "total_duration": total_duration,
        "total_frames": n_frames,
        "fps": fps,
        "scenes": timeline_scenes,
        "rms_env": rms_env,
    }
    (AUDIO_DIR / "timeline.json").write_text(json.dumps(tl, indent=2, ensure_ascii=False), encoding="utf-8")
    print(f"Saved mastered audio & timeline -> {AUDIO_DIR}")


if __name__ == "__main__":
    asyncio.run(main())
