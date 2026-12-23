"""
How Banks Actually Create Money — Deterministic 1920x1080 24fps MP4 Renderer
Usage:
  python render_doc_video.py --preview   -> 10 QA keyframe PNGs across all 6 scenes
  python render_doc_video.py             -> Full 1080p H.264 + AAC documentary MP4
"""
import argparse
import json
import subprocess
import time
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path

import imageio_ffmpeg
from playwright.sync_api import sync_playwright

BUILD_DIR = Path(__file__).resolve().parent
EP_DIR = BUILD_DIR.parent
SCENE_HTML = BUILD_DIR / "doc_scene.html"
TIMELINE_PATH = BUILD_DIR / "audio" / "timeline.json"
AUDIO_PATH = BUILD_DIR / "audio" / "final_master_audio.wav"
PREVIEW_DIR = BUILD_DIR / "previews"
SEG_DIR = BUILD_DIR / "segments"
CHROME_PATH = r"C:\Program Files\Google\Chrome\Application\chrome.exe"
FFMPEG = imageio_ffmpeg.get_ffmpeg_exe()


def init_page(pw, timeline: dict):
    launch_kw = {
        "headless": True,
        "args": [
            "--disable-gpu-sandbox",
            "--no-sandbox",
            "--disable-dev-shm-usage",
            "--allow-file-access-from-files",
            "--force-device-scale-factor=1",
        ],
    }
    if Path(CHROME_PATH).exists():
        launch_kw["executable_path"] = CHROME_PATH
    browser = pw.chromium.launch(**launch_kw)
    page = browser.new_page(viewport={"width": 1920, "height": 1080}, device_scale_factor=1)
    page.goto(SCENE_HTML.as_uri(), wait_until="load")
    page.evaluate("""() => Promise.all(Array.from(document.images).map(img => {
        if (img.complete) return Promise.resolve();
        return new Promise(r => { img.onload = r; img.onerror = r; });
    }))""")
    page.evaluate("tl => { window.TIMELINE = tl; window.renderAt(0.0); }", timeline)
    return browser, page


def render_previews(timeline: dict) -> None:
    PREVIEW_DIR.mkdir(parents=True, exist_ok=True)
    m = {s["id"]: s for s in timeline["scenes"]}
    lerp = lambda a, b, u: a + (b - a) * u
    samples = [
        ("01_s1_vault", lerp(m["s1_hook"]["start"], m["s1_hook"]["end"], 0.22)),
        ("02_s1_cash", lerp(m["s1_hook"]["start"], m["s1_hook"]["end"], 0.72)),
        ("03_s2_arjun", lerp(m["s2_problem"]["start"], m["s2_problem"]["end"], 0.14)),
        ("04_s2_flatline", lerp(m["s2_problem"]["start"], m["s2_problem"]["end"], 0.68)),
        ("05_s3_stylus", lerp(m["s3_mechanism"]["start"], m["s3_mechanism"]["end"], 0.12)),
        ("06_s3_double_entry", lerp(m["s3_mechanism"]["start"], m["s3_mechanism"]["end"], 0.44)),
        ("07_s3_hero_room", lerp(m["s3_mechanism"]["start"], m["s3_mechanism"]["end"], 0.70)),
        ("08_s4_monolith", lerp(m["s4_hidden"]["start"], m["s4_hidden"]["end"], 0.18)),
        ("09_s4_erasure", lerp(m["s4_hidden"]["start"], m["s4_hidden"]["end"], 0.70)),
        ("10_s5_ripple", lerp(m["s5_realworld"]["start"], m["s5_realworld"]["end"], 0.24)),
        ("11_s5_ceiling", lerp(m["s5_realworld"]["start"], m["s5_realworld"]["end"], 0.54)),
        ("12_s5_rbi_dial", lerp(m["s5_realworld"]["start"], m["s5_realworld"]["end"], 0.84)),
        ("13_s6_city", lerp(m["s6_conclusion"]["start"], m["s6_conclusion"]["end"], 0.52)),
        ("14_s6_end", lerp(m["s6_conclusion"]["start"], m["s6_conclusion"]["end"], 0.88)),
    ]
    with sync_playwright() as pw:
        browser, page = init_page(pw, timeline)
        for name, ts in samples:
            page.evaluate("t => window.renderAt(t)", ts)
            out_p = PREVIEW_DIR / f"{name}.png"
            page.screenshot(path=str(out_p), type="png")
            print(f"  QA Preview: {out_p.name} (t={ts:.2f}s)")
        browser.close()
    print(f"Saved {len(samples)} QA previews to {PREVIEW_DIR}")


def render_segment(args: tuple[int, int, int, str, dict]) -> str:
    idx, f0, f1, seg_path, timeline = args
    fps = timeline["fps"]
    cmd = [
        FFMPEG, "-y", "-hide_banner", "-loglevel", "error",
        "-f", "image2pipe", "-vcodec", "mjpeg", "-framerate", str(fps), "-i", "-",
        "-c:v", "libx264", "-preset", "veryfast", "-crf", "18",
        "-pix_fmt", "yuv420p", "-r", str(fps),
        seg_path,
    ]
    proc = subprocess.Popen(cmd, stdin=subprocess.PIPE)
    t0 = time.time()
    count = f1 - f0
    with sync_playwright() as pw:
        browser, page = init_page(pw, timeline)
        for fi in range(f0, f1):
            page.evaluate("t => window.renderAt(t)", fi / fps)
            buf = page.screenshot(type="jpeg", quality=92)
            proc.stdin.write(buf)
            done = fi - f0 + 1
            if done % 120 == 0 or done == count:
                dt = time.time() - t0
                print(f"  [Worker {idx}] {done}/{count} frames ({done/max(0.1,dt):.1f} fps)", flush=True)
        browser.close()
    proc.stdin.close()
    if proc.wait() != 0:
        raise RuntimeError(f"Segment {idx} failed")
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
        tasks.append((wi, f0, f1, str(SEG_DIR / f"seg_{wi}.mp4"), timeline))

    t0 = time.time()
    with ProcessPoolExecutor(max_workers=len(tasks)) as ex:
        seg_files = list(ex.map(render_segment, tasks))

    concat_txt = SEG_DIR / "concat.txt"
    concat_txt.write_text("\n".join(f"file '{Path(p).as_posix()}'" for p in seg_files), encoding="utf-8")

    final_mp4 = EP_DIR / timeline["output_filename"]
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
    dt = time.time() - t0
    mb = final_mp4.stat().st_size / (1024 * 1024)
    print(f"\nDONE! {final_mp4} ({mb:.1f} MB) rendered in {dt:.1f}s")


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--preview", action="store_true")
    ap.add_argument("--workers", type=int, default=4)
    args = ap.parse_args()
    tl = json.loads(TIMELINE_PATH.read_text(encoding="utf-8"))
    if args.preview:
        render_previews(tl)
    else:
        render_full(tl, workers=args.workers)


if __name__ == "__main__":
    main()
