import json
import shutil
import subprocess
import time
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path

import render_video as rv

ROOT = Path(__file__).resolve().parent.parent
SEG_DIR = ROOT / "renders" / "segments"


def main():
    tl = json.loads((ROOT / "assets" / "audio" / "timeline.json").read_text(encoding="utf-8"))
    total = tl["total_frames"]
    chunk = (total + 4 - 1) // 4
    seg3_start = 3 * chunk  # exact boundary of old seg_3 (2046)
    seg3_end = total        # 2725

    n_w = 4
    span = seg3_end - seg3_start
    sub = (span + n_w - 1) // n_w
    tasks = []
    for i in range(n_w):
        f0 = seg3_start + i * sub
        f1 = min(seg3_end, f0 + sub)
        if f0 < f1:
            tasks.append((i, f0, f1, str(SEG_DIR / f"seg_3_p{i}.mp4"), tl))

    t0 = time.time()
    print(f"Re-rendering frames {seg3_start}..{seg3_end} ({span} frames) across {len(tasks)} workers...")
    with ProcessPoolExecutor(max_workers=len(tasks)) as ex:
        parts = list(ex.map(rv.render_segment, tasks))

    all_segs = [SEG_DIR / "seg_0.mp4", SEG_DIR / "seg_1.mp4", SEG_DIR / "seg_2.mp4"] + [Path(p) for p in parts]
    concat_txt = SEG_DIR / "concat_updated.txt"
    lines = [f"file '{p.resolve().as_posix()}'" for p in all_segs]
    concat_txt.write_text("\n".join(lines), encoding="utf-8")

    final_mp4 = ROOT / "output" / "AI_With_Sanket_What_Is_LangGraph.mp4"
    cmd = [
        rv.FFMPEG, "-y", "-hide_banner", "-loglevel", "error",
        "-f", "concat", "-safe", "0", "-i", str(concat_txt),
        "-i", str(rv.AUDIO_PATH),
        "-c:v", "copy",
        "-c:a", "aac", "-b:a", "192k", "-ar", "48000", "-ac", "2",
        "-movflags", "+faststart",
        "-shortest",
        str(final_mp4),
    ]
    subprocess.run(cmd, check=True)
    shutil.copy2(final_mp4, ROOT / "AI_With_Sanket_What_Is_LangGraph.mp4")

    # Quick QA check + extract final outro frame from updated MP4
    r = subprocess.run(
        [rv.FFMPEG, "-hide_banner", "-i", str(final_mp4), "-vf", "blackdetect=d=0.1:pix_th=0.05", "-f", "null", "-"],
        capture_output=True, text=True,
    )
    blacks = [l for l in r.stderr.splitlines() if "black_start" in l]
    dur = [l for l in r.stderr.splitlines() if "Duration:" in l]
    print("DURATION:", dur[0] if dur else "unknown")
    print("BLACK FRAMES:", len(blacks))
    subprocess.run([
        rv.FFMPEG, "-y", "-hide_banner", "-loglevel", "error",
        "-ss", "00:01:28.5", "-i", str(final_mp4), "-vframes", "1",
        str(ROOT / "renders" / "previews" / "qa_outro_updated.png"),
    ], check=True)
    mb = final_mp4.stat().st_size / (1024 * 1024)
    print(f"UPDATED MP4 DONE: {final_mp4} ({mb:.1f} MB) in {time.time()-t0:.1f}s")


if __name__ == "__main__":
    main()
