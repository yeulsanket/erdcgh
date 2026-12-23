"""
AI WITH SANKET — 1920x1080 Brand Launch Video Renderer (Playwright + FFmpeg)
Supports:
  python episodes/brand_launch/render_video.py --preview
  python episodes/brand_launch/render_video.py --workers 4
"""
import argparse
import json
import subprocess
import time
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path

import imageio_ffmpeg
from playwright.sync_api import sync_playwright

WORK_DIR = Path(__file__).resolve().parent
ROOT = WORK_DIR.parent.parent
SCENE_HTML = WORK_DIR / "scene.html"
TIMELINE_PATH = WORK_DIR / "audio" / "timeline.json"
AUDIO_PATH = WORK_DIR / "audio" / "final_master_audio.wav"
PREVIEW_DIR = WORK_DIR / "previews"
SEG_DIR = WORK_DIR / "segments"
CHROME_PATH = r"C:\Program Files\Google\Chrome\Application\chrome.exe"
FFMPEG = imageio_ffmpeg.get_ffmpeg_exe()


def init_page(pw, timeline: dict):
    browser = pw.chromium.launch(
        executable_path=CHROME_PATH,
        headless=True,
        args=[
            "--disable-gpu-sandbox",
            "--no-sandbox",
            "--disable-dev-shm-usage",
            "--allow-file-access-from-files",
            "--force-device-scale-factor=1",
        ],
    )
    page = browser.new_page(viewport={"width": 1920, "height": 1080}, device_scale_factor=1)
    page.goto(SCENE_HTML.as_uri(), wait_until="load")
    page.evaluate("() => document.fonts ? document.fonts.ready : Promise.resolve()")
    page.evaluate("tl => { window.TIMELINE = tl; window.renderAt(0.0); }", timeline)
    return browser, page


def render_previews(timeline: dict) -> None:
    PREVIEW_DIR.mkdir(parents=True, exist_ok=True)
    sc_map = {s["id"]: s for s in timeline["scenes"]}
    samples = [
        ("01_s1_hook_a", sc_map["s1_hook"]["start"] + 1.8),
        ("02_s1_hook_b", sc_map["s1_hook"]["end"] - 1.2),
        ("03_s2_reveal", sc_map["s2_reveal"]["start"] + 2.2),
        ("04_s3_universe", sc_map["s3_universe"]["start"] + 2.5),
        ("05_s4_ml_motion", sc_map["s4_ml"]["start"] + 4.0),
        ("06_s5_dl_attention", sc_map["s5_dl"]["start"] + 4.2),
        ("07_s6_stack", sc_map["s6_stack"]["start"] + 2.8),
        ("08_s7_finale", sc_map["s7_finale"]["start"] + 2.5),
    ]
    with sync_playwright() as pw:
        browser, page = init_page(pw, timeline)
        for name, ts in samples:
            page.evaluate("t => window.renderAt(t)", ts)
            out_p = PREVIEW_DIR / f"{name}.png"
            page.screenshot(path=str(out_p), type="png")
            print(f"  Preview: {out_p.name} (t={ts:.2f}s)")
        browser.close()
    print(f"Saved {len(samples)} previews to {PREVIEW_DIR}")


def render_segment(args):
    seg_idx, f_start, f_end, seg_path, timeline = args
    fps = timeline["fps"]
    cmd = [
        FFMPEG, "-y", "-hide_banner", "-loglevel", "error",
        "-f", "image2pipe", "-vcodec", "mjpeg", "-framerate", str(fps), "-i", "-",
        "-c:v", "libx264", "-preset", "veryfast", "-crf", "17",
        "-pix_fmt", "yuv420p", "-r", str(fps),
        seg_path,
    ]
    proc = subprocess.Popen(cmd, stdin=subprocess.PIPE)
    t0 = time.time()
    count = f_end - f_start
    with sync_playwright() as pw:
        browser, page = init_page(pw, timeline)
        for fi in range(f_start, f_end):
            page.evaluate("t => window.renderAt(t)", fi / fps)
            buf = page.screenshot(type="jpeg", quality=92)
            proc.stdin.write(buf)
            done = fi - f_start + 1
            if done % 120 == 0 or done == count:
                dt = time.time() - t0
                print(f"  [Worker {seg_idx}] {done}/{count} frames ({done/max(0.1,dt):.1f} fps)", flush=True)
        browser.close()
    proc.stdin.close()
    ret = proc.wait()
    if ret != 0:
        raise RuntimeError(f"FFmpeg segment {seg_idx} failed: {ret}")
    return seg_path


def render_full(timeline: dict, workers: int = 4) -> None:
    SEG_DIR.mkdir(parents=True, exist_ok=True)
    total_frames = timeline["total_frames"]
    print(f"Rendering {total_frames} frames ({timeline['total_duration']:.2f}s @ {timeline['fps']} fps, 1920x1080) with {workers} workers...")

    chunk = (total_frames + workers - 1) // workers
    tasks = []
    for wi in range(workers):
        f0 = wi * chunk
        f1 = min(total_frames, (wi + 1) * chunk)
        if f0 >= f1:
            continue
        seg_p = str(SEG_DIR / f"seg_{wi}.mp4")
        tasks.append((wi, f0, f1, seg_p, timeline))

    t0 = time.time()
    with ProcessPoolExecutor(max_workers=len(tasks)) as ex:
        seg_files = list(ex.map(render_segment, tasks))

    concat_txt = SEG_DIR / "concat.txt"
    concat_txt.write_text("\n".join(f"file '{Path(p).as_posix()}'" for p in seg_files), encoding="utf-8")

    final_mp4 = ROOT / timeline["meta"]["output_filename"]
    cmd = [
        FFMPEG, "-y", "-hide_banner", "-loglevel", "error",
        "-f", "concat", "-safe", "0", "-i", str(concat_txt),
        "-i", str(AUDIO_PATH),
        "-c:v", "copy",
        "-c:a", "aac", "-b:a", "192k", "-ar", "48000", "-ac", "2",
        "-movflags", "+faststart",
        "-shortest",
        str(final_mp4),
    ]
    res = subprocess.run(cmd, capture_output=True, text=True)
    if res.returncode != 0:
        raise RuntimeError(f"Final mux failed: {res.stderr}")
    elapsed = time.time() - t0
    size_mb = final_mp4.stat().st_size / (1024 * 1024)
    print(f"\nDONE! Rendered {final_mp4} ({size_mb:.1f} MB) in {elapsed:.1f}s")


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--preview", action="store_true")
    ap.add_argument("--workers", type=int, default=4)
    args = ap.parse_args()
    timeline = json.loads(TIMELINE_PATH.read_text(encoding="utf-8"))
    if args.preview:
        render_previews(timeline)
    else:
        render_full(timeline, args.workers)


if __name__ == "__main__":
    main()
