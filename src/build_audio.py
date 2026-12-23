"""
AI WITH SANKET — Narration Synthesis, Audio Mastering & Score/SFX Mixer
Strictly uses assets/voice_profile/AI_WITH_SANKET_MASTER_VOICE.json for every segment.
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

from script_data import SCENES, VIDEO_META
import music_sfx as ms

ROOT = Path(__file__).resolve().parent.parent
VOICE_PROFILE_PATH = ROOT / "assets" / "voice_profile" / "AI_WITH_SANKET_MASTER_VOICE.json"
AUDIO_DIR = ROOT / "assets" / "audio"
AUDIO_DIR.mkdir(parents=True, exist_ok=True)
FFMPEG = imageio_ffmpeg.get_ffmpeg_exe()
SR = ms.SR


def load_wav_mono_or_stereo(path: Path) -> np.ndarray:
    with wave.open(str(path), "rb") as wf:
        ch = wf.getnchannels()
        sr = wf.getframerate()
        assert sr == SR, f"Expected {SR}Hz, got {sr}"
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


def map_chunks_to_words(display_chunks: list[str], words: list[dict], speech_dur: float, scene_start: float) -> list[dict]:
    """
    Distribute display subtitle chunks across the actual spoken word timeline
    proportionally by character/syllable weight (always anchored to real TTS start/end).
    """
    if not words:
        w_start, w_end = 0.0, speech_dur
    else:
        w_start = max(0.0, words[0]["start"] - 0.04)
        w_end = min(speech_dur, words[-1]["end"] + 0.08)

    # Weight each chunk by clean word count (plus punctuation pause weight)
    def chunk_weight(ch: str) -> float:
        clean = ch.replace("*", "")
        w = max(1.0, len(clean))
        if "!" in clean or "?" in clean or "..." in clean:
            w += 6.0
        elif "—" in clean or "." in clean or "," in clean or ":" in clean:
            w += 3.5
        return w

    weights = [chunk_weight(c) for c in display_chunks]
    total_w = sum(weights)
    span = max(0.2, w_end - w_start)

    out = []
    cur = w_start
    for idx, (ch, wt) in enumerate(zip(display_chunks, weights)):
        dur = span * (wt / total_w)
        c_end = w_end if idx == len(display_chunks) - 1 else cur + dur
        out.append({
            "text": ch,
            "start": round(scene_start + cur, 3),
            "end": round(scene_start + c_end, 3),
        })
        cur = c_end
    return out


async def main() -> None:
    profile = json.loads(VOICE_PROFILE_PATH.read_text(encoding="utf-8"))
    print(f"Using locked voice profile: {profile['profile_name']} ({profile['voice_id']} {profile['prosody']})")

    # Save permanent reference if not yet saved
    ref_path = ROOT / profile["reference_audio"]
    voice_chain = profile["ffmpeg_voice_chain"]

    lead_in_s = 0.28
    cursor = lead_in_s
    timeline_scenes = []
    voice_segments = []

    for i, sc in enumerate(SCENES):
        raw_mp3, words = await synth_scene(sc, profile)
        if i == 0 and not ref_path.exists():
            run_ffmpeg(["-i", str(raw_mp3), "-c:a", "libmp3lame", "-b:a", "192k", str(ref_path)])

        proc_wav = AUDIO_DIR / f"{sc['id']}_proc.wav"
        # Convert to 48kHz stereo with locked voice EQ/compression/loudnorm chain
        run_ffmpeg([
            "-i", str(raw_mp3),
            "-af", f"{voice_chain},aresample={SR}",
            "-ac", "2", "-ar", str(SR),
            "-c:a", "pcm_s16le",
            str(proc_wav),
        ])
        arr = load_wav_mono_or_stereo(proc_wav)
        # Trim trailing extreme silence while keeping natural tail
        energy = np.max(np.abs(arr), axis=1)
        nz = np.where(energy > 0.008)[0]
        if len(nz) > 0:
            end_idx = min(len(arr), nz[-1] + int(0.08 * SR))
            start_idx = max(0, nz[0] - int(0.03 * SR))
            arr = arr[start_idx:end_idx]
            shift_s = start_idx / SR
            for w in words:
                w["start"] = max(0.0, w["start"] - shift_s)
                w["end"] = max(w["start"] + 0.04, w["end"] - shift_s)

        dur_s = len(arr) / SR
        scene_start = cursor
        scene_end = cursor + dur_s + sc["pause_after_s"]
        chunks = map_chunks_to_words(sc["display_chunks"], words, dur_s, scene_start)

        timeline_scenes.append({
            "id": sc["id"],
            "act": sc["act"],
            "start": round(scene_start if i > 0 else 0.0, 3),
            "speech_start": round(scene_start, 3),
            "speech_end": round(scene_start + dur_s, 3),
            "end": round(scene_end, 3),
            "duration": round(scene_end - (scene_start if i > 0 else 0.0), 3),
            "pause_after_s": sc["pause_after_s"],
            "chunks": chunks,
            "word_count": len(words),
        })
        voice_segments.append((scene_start, arr))
        print(f"  [{sc['id']}] speech={dur_s:.2f}s  scene=[{scene_start:.2f} -> {scene_end:.2f}]  words={len(words)}")
        cursor = scene_end

    total_duration = round(cursor, 3)
    print(f"\nTOTAL DURATION: {total_duration:.2f}s ({total_duration/60:.2f} min)")

    # Build full voice track
    total_samples = int(math.ceil(total_duration * SR))
    voice_track = np.zeros((total_samples, 2), dtype=np.float32)
    for st, arr in voice_segments:
        s0 = int(st * SR)
        s1 = min(total_samples, s0 + len(arr))
        voice_track[s0:s1] += arr[:s1 - s0]

    # Save standalone mastered voice WAV (useful for inspecting or waveform reactivity)
    ms.save_wav_stereo(AUDIO_DIR / "narration_only.wav", voice_track)

    # Extract 30fps RMS envelope for character mouth/aura/waveform reactivity!
    fps = VIDEO_META["fps"]
    hop = int(SR / fps)
    n_frames = int(math.ceil(total_duration * fps))
    rms_env = []
    for f in range(n_frames):
        s0 = f * hop
        s1 = min(total_samples, s0 + hop)
        if s1 <= s0:
            rms_env.append(0.0)
        else:
            val = float(np.sqrt(np.mean(voice_track[s0:s1] ** 2)))
            rms_env.append(round(min(1.0, val * 5.2), 3))

    # Build sidechain ducking curve from voice amplitude
    block = int(0.05 * SR)  # 50ms window
    n_blk = int(math.ceil(total_samples / block))
    speech_env = np.zeros(n_blk, dtype=np.float32)
    for b in range(n_blk):
        seg = voice_track[b * block:min(total_samples, (b + 1) * block)]
        speech_env[b] = 1.0 if float(np.sqrt(np.mean(seg ** 2))) > 0.025 else 0.0
    # Smooth attack/release
    smooth = np.zeros_like(speech_env)
    val = 0.0
    for b in range(n_blk):
        target = speech_env[b]
        alpha = 0.55 if target > val else 0.08
        val = val + alpha * (target - val)
        smooth[b] = val
    duck_curve = np.interp(
        np.arange(total_samples, dtype=np.float32),
        np.arange(n_blk, dtype=np.float32) * block,
        1.0 - 0.52 * smooth,
    ).astype(np.float32)

    # Generate original futuristic electronic background music
    print("Synthesizing futuristic electronic background score (112 BPM)...")
    music = ms.generate_music_bed(total_duration, bpm=112.0)
    music_ducked = music * (0.28 * duck_curve[:, None])

    # Place synced cinematic SFX cues tied directly to scene timestamps
    sfx = np.zeros((total_samples, 2), dtype=np.float32)
    sc_map = {s["id"]: s for s in timeline_scenes}

    def cue(clip, t_s, gain=0.45):
        ms.overlay(sfx, clip, max(0.0, t_s), gain)

    # S1: Hook opener + ₹45k crash slam
    s1 = sc_map["s1_hook"]
    cue(ms.sfx_riser(0.55), 0.0, 0.42)
    cue(ms.sfx_impact_boom(0.6), 0.15, 0.35)
    cue(ms.sfx_crash_glitch(0.6), s1["speech_end"] - 1.35, 0.52)

    # S2: Linear chain whoosh + warning ticks
    s2 = sc_map["s2_problem"]
    cue(ms.sfx_whoosh(0.36), s2["start"] - 0.08, 0.40)
    cue(ms.sfx_digital_pop(520), s2["start"] + 3.2, 0.32)
    cue(ms.sfx_digital_pop(620), s2["start"] + 4.1, 0.32)
    cue(ms.sfx_error_buzz(0.32), s2["speech_end"] - 0.9, 0.32)

    # S3: ENTER LANGGRAPH epic drop
    s3 = sc_map["s3_langgraph_intro"]
    cue(ms.sfx_riser(0.75), s3["start"] - 0.45, 0.38)
    cue(ms.sfx_impact_boom(0.75, 130, 32), s3["start"] + 0.08, 0.46)
    cue(ms.sfx_success_chime(0.6), s3["start"] + 0.65, 0.25)

    # S4: State whiteboard pop
    s4 = sc_map["s4_state"]
    cue(ms.sfx_whoosh(0.34, 340, 1800), s4["start"] - 0.05, 0.36)
    cue(ms.sfx_digital_pop(740), s4["start"] + 1.0, 0.30)
    cue(ms.sfx_digital_pop(880), s4["start"] + 3.2, 0.26)
    cue(ms.sfx_digital_pop(990), s4["start"] + 5.6, 0.26)

    # S5: 3 Nodes pop in sequence
    s5 = sc_map["s5_nodes"]
    cue(ms.sfx_whoosh(0.34), s5["start"] - 0.05, 0.35)
    cue(ms.sfx_digital_pop(600), s5["start"] + 1.9, 0.32)
    cue(ms.sfx_digital_pop(760), s5["start"] + 3.0, 0.32)
    cue(ms.sfx_digital_pop(920), s5["start"] + 4.1, 0.32)

    # S6: Conditional Edge & Retry Loop — THE SHOWSTOPPER
    s6 = sc_map["s6_loops"]
    cue(ms.sfx_whoosh(0.38), s6["start"] - 0.06, 0.38)
    cue(ms.sfx_error_buzz(0.35), s6["start"] + 4.9, 0.38)
    cue(ms.sfx_switch_flip(0.26), s6["start"] + 7.1, 0.46)
    cue(ms.sfx_whoosh(0.30, 500, 2000), s6["start"] + 7.5, 0.36)
    cue(ms.sfx_success_chime(0.75), s6["speech_end"] - 1.35, 0.42)

    # S7: Checkpoint Pause + Human Approval tap
    s7 = sc_map["s7_human_loop"]
    cue(ms.sfx_whoosh(0.34), s7["start"] - 0.05, 0.34)
    cue(ms.sfx_notification_ping(0.45), s7["start"] + 4.2, 0.42)
    cue(ms.sfx_switch_flip(0.20), s7["speech_end"] - 1.8, 0.36)
    cue(ms.sfx_success_chime(0.70), s7["speech_end"] - 1.25, 0.38)

    # S8: Recap split
    s8 = sc_map["s8_recap"]
    cue(ms.sfx_whoosh(0.34), s8["start"] - 0.05, 0.36)
    cue(ms.sfx_digital_pop(680), s8["start"] + 1.0, 0.28)
    cue(ms.sfx_digital_pop(960), s8["start"] + 3.2, 0.28)

    # S9: Brand Outro signature impact
    s9 = sc_map["s9_outro"]
    cue(ms.sfx_riser(0.65), s9["start"] - 0.35, 0.34)
    cue(ms.sfx_impact_boom(0.85, 115, 30), s9["start"] + 0.05, 0.44)
    cue(ms.sfx_success_chime(0.85), s9["speech_end"] - 0.85, 0.34)

    # Combine stems
    premix = voice_track * 0.96 + music_ducked + sfx * 0.72
    peak = float(np.max(np.abs(premix)))
    if peak > 0.96:
        premix *= 0.96 / peak

    premix_wav = AUDIO_DIR / "premix_48k.wav"
    ms.save_wav_stereo(premix_wav, premix)

    # Final broadcast loudness master (-14 LUFS, -1 dBTP)
    master_wav = AUDIO_DIR / "final_master_audio.wav"
    run_ffmpeg([
        "-i", str(premix_wav),
        "-af", "loudnorm=I=-14:TP=-1.0:LRA=9,aresample=48000",
        "-ac", "2", "-ar", str(SR),
        "-c:a", "pcm_s16le",
        str(master_wav),
    ])

    # Save timeline + voice RMS envelope JSON for the HTML5 animation engine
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
