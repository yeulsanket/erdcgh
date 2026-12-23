"""
VIRAL V2 Renderer — 1920x1080 30fps H.264 + AAC MP4
Usage:
  python render_viral_video.py --preview
  python render_viral_video.py --workers 4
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
SCENE_HTML = BUILD_DIR / "viral_scene.html"
TIMELINE_PATH = BUILD_DIR / "audio_v2" / "timeline_v2.json"
AUDIO_PATH = BUILD_DIR / "audio_v2" / "final_master_v2.wav"
PREVIEW_DIR = BUILD_DIR / "previews_v2"
SEG_DIR = BUILD_DIR / "segments_v2"
CHROME_PATH = r"C:\Program Files\Google\Chrome\Application\chrome.exe"
FFMPEG = imageio_ffmpeg.get_ffmpeg_exe()


def init_page(pw, timeline: dict):
    kw = {
        "headless": True,
        "args": [
            "--disable-gpu-sandbox", "--no-sandbox", "--disable-dev-shm-usage",
            "--allow-file-access-from-files", "--force-device-scale-factor=1",
        ],
    }
    if Path(CHROME_PATH).exists():
        kw["executable_path"] = CHROME_PATH
    browser = pw.chromium.launch(**kw)
    page = browser.new_page(viewport={"width": 1920, "height": 1080}, device_scale_factor=1)
    page.goto(SCENE_HTML.as_uri(), wait_until="load")
    page.evaluate("""() => Promise.all(Array.from(document.images).map(img =>
        img.complete ? Promise.resolve() : new Promise(r => { img.onload = r; img.onerror = r; })))""")
    page.evaluate("tl => { window.TIMELINE = tl; window.renderAt(0.0); }", timeline)
    return browser, page


def render_previews(tl: dict) -> None:
    PREVIEW_DIR.mkdir(parents=True, exist_ok=True)
    m = {s["id"]: s for s in tl["scenes"]}
    lp = lambda a, b, u: a + (b - a) * u
    samples = [
        ("01_empty", lp(m["v1_hook"]["start"], m["v1_hook"]["end"], 0.42)),
        ("02_myth", lp(m["v1_hook"]["start"], m["v1_hook"]["end"], 0.90)),
        ("03_250k", lp(m["v2_mystery"]["start"], m["v2_mystery"]["end"], 0.36)),
        ("04_zero", lp(m["v2_mystery"]["start"], m["v2_mystery"]["end"], 0.56)),
        ("05_loans_deposits", lp(m["v3_twist"]["start"], m["v3_twist"]["end"], 0.34)),
        ("06_bars", lp(m["v3_twist"]["start"], m["v3_twist"]["end"], 0.74)),
        ("07_97pct", lp(m["v4_scale"]["start"], m["v4_scale"]["end"], 0.14)),
        ("08_3pct", lp(m["v4_scale"]["start"], m["v4_scale"]["end"], 0.36)),
        ("09_deleted", lp(m["v4_scale"]["start"], m["v4_scale"]["end"], 0.76)),
        ("10_engine", lp(m["v5_power"]["start"], m["v5_power"]["end"], 0.25)),
        ("11_brakes", lp(m["v5_power"]["start"], m["v5_power"]["end"], 0.54)),
        ("12_rbi", lp(m["v5_power"]["start"], m["v5_power"]["end"], 0.84)),
        ("13_outro", lp(m["v6_outro"]["start"], m["v6_outro"]["end"], 0.42)),
    ]
    with sync_playwright() as pw:
        browser, page = init_page(pw, tl)
        for name, ts in samples:
            page.evaluate("t => window.renderAt(t)", ts)
            p = PREVIEW_DIR / f"{name}.png"
            page.screenshot(path=str(p), type="png")
            print(f"  QA V2: {p.name} (t={ts:.2f}s)")
        browser.close()


def render_seg(args) -> str:
    idx, f0, f1, seg_path, tl = args
    fps = tl["fps"]
    proc = subprocess.Popen([
        FFMPEG, "-y", "-hide_banner", "-loglevel", "error",
        "-f", "image2pipe", "-vcodec", "mjpeg", "-framerate", str(fps), "-i", "-",
        "-c:v", "libx264", "-preset", "veryfast", "-crf", "18",
        "-pix_fmt", "yuv420p", "-r", str(fps), seg_path,
    ], stdin=subprocess.PIPE)
    t0 = time.time(); cnt = f1 - f0
    with sync_playwright() as pw:
        browser, page = init_page(pw, tl)
        for fi in range(f0, f1):
            page.evaluate("t => window.renderAt(t)", fi / fps)
            proc.stdin.write(page.screenshot(type="jpeg", quality=92))
            done = fi - f0 + 1
            if done % 150 == 0 or done == cnt:
                print(f"  [W{idx}] {done}/{cnt} ({done/max(0.1,time.time()-t0):.1f} fps)", flush=True)
        browser.close()
    proc.stdin.close()
    if proc.wait() != 0:
        raise RuntimeError(f"Segment {idx} failed")
    return seg_path


def render_full(tl: dict, workers: int = 4) -> None:
    SEG_DIR.mkdir(parents=True, exist_ok=True)
    n = tl["total_frames"]
    ch = (n + workers - 1) // workers
    tasks = [(w, w*ch, min(n, (w+1)*ch), str(SEG_DIR / f"seg_{w}.mp4"), tl) for w in range(workers) if w*ch < n]
    print(f"Rendering VIRAL V2: {n} frames ({tl['total_duration']:.2f}s @ {tl['fps']}fps) with {len(tasks)} workers...")
    t0 = time.time()
    with ProcessPoolExecutor(max_workers=len(tasks)) as ex:
        segs = list(ex.map(render_seg, tasks))
    ct = SEG_DIR / "concat.txt"
    ct.write_text("\n".join(f"file '{Path(p).as_posix()}'" for p in segs), encoding="utf-8")
    out = EP_DIR / tl["output_filename"]
    res = subprocess.run([
        FFMPEG, "-y", "-hide_banner", "-loglevel", "error",
        "-f", "concat", "-safe", "0", "-i", str(ct), "-i", str(AUDIO_PATH),
        "-c:v", "copy", "-c:a", "aac", "-b:a", "192k", "-ar", "48000", "-ac", "2",
        "-movflags", "+faststart", "-shortest", str(out),
    ], capture_output=True, text=True)
    if res.returncode != 0:
        raise RuntimeError(res.stderr)
    print(f"\nDONE! {out} ({out.stat().st_size/(1024*1024):.1f} MB) in {time.time()-t0:.1f}s")


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("--preview", action="store_true")
    ap.add_argument("--workers", type=int, default=4)
    a = ap.parse_args()
    tl = json.loads(TIMELINE_PATH.read_text(encoding="utf-8"))
    render_previews(tl) if a.preview else render_full(tl, a.workers)
