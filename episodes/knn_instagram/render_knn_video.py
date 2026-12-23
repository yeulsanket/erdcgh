"""
AI WITH SANKET — KNN Instagram Reel Renderer (1080x1920 @ 30fps H.264 + AAC)
"""
import argparse
import json
import subprocess
import time
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path

import imageio_ffmpeg
from playwright.sync_api import sync_playwright

EP_DIR = Path(__file__).resolve().parent
ROOT = EP_DIR.parent.parent
SCENE_HTML = EP_DIR / "knn_scene.html"
TIMELINE_PATH = EP_DIR / "audio" / "timeline_knn.json"
AUDIO_PATH = EP_DIR / "audio" / "final_master_knn.wav"
PREVIEW_DIR = EP_DIR / "previews"
SEG_DIR = EP_DIR / "segments"
CHROME_PATH = r"C:\Program Files\Google\Chrome\Application\chrome.exe"
FFMPEG = imageio_ffmpeg.get_ffmpeg_exe()


def init_page(pw, tl: dict):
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
    page = browser.new_page(viewport={"width": 1080, "height": 1920}, device_scale_factor=1)
    page.goto(SCENE_HTML.as_uri(), wait_until="load")
    page.evaluate("tl => { window.TIMELINE = tl; window.renderAt(0.0); }", tl)
    return browser, page


def render_previews(tl: dict) -> None:
    PREVIEW_DIR.mkdir(parents=True, exist_ok=True)
    m = {s["id"]: s for s in tl["scenes"]}
    lp = lambda a, b, u: a + (b - a) * u
    samples = [
        ("01_hook_skip", lp(m["k1_hook"]["start"], m["k1_hook"]["end"], 0.18)),
        ("02_hook_knn", lp(m["k1_hook"]["start"], m["k1_hook"]["end"], 0.72)),
        ("03_radar", lp(m["k2_setup"]["start"], m["k2_setup"]["end"], 0.72)),
        ("04_k1_red", lp(m["k3_kflip"]["start"], m["k3_kflip"]["end"], 0.28)),
        ("05_k3_blue", lp(m["k3_kflip"]["start"], m["k3_kflip"]["end"], 0.54)),
        ("06_k5_red", lp(m["k3_kflip"]["start"], m["k3_kflip"]["end"], 0.78)),
        ("07_lazy", lp(m["k4_secret"]["start"], m["k4_secret"]["end"], 0.18)),
        ("08_slow", lp(m["k4_secret"]["start"], m["k4_secret"]["end"], 0.52)),
        ("09_scale", lp(m["k4_secret"]["start"], m["k4_secret"]["end"], 0.85)),
        ("10_usecases", lp(m["k5_realworld"]["start"], m["k5_realworld"]["end"], 0.34)),
        ("11_cta", lp(m["k5_realworld"]["start"], m["k5_realworld"]["end"], 0.80)),
    ]
    with sync_playwright() as pw:
        browser, page = init_page(pw, tl)
        for name, ts in samples:
            page.evaluate("t => window.renderAt(t)", ts)
            p = PREVIEW_DIR / f"{name}.png"
            page.screenshot(path=str(p), type="png")
            print(f"  QA: {p.name} (t={ts:.2f}s)")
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
            proc.stdin.write(page.screenshot(type="jpeg", quality=90))
            done = fi - f0 + 1
            if done % 100 == 0 or done == cnt:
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
    print(f"Rendering KNN Instagram Reel: {n} frames ({tl['total_duration']:.2f}s @ 30fps, 1080x1920)...")
    t0 = time.time()
    with ProcessPoolExecutor(max_workers=len(tasks)) as ex:
        segs = list(ex.map(render_seg, tasks))
    ct = SEG_DIR / "concat.txt"
    ct.write_text("\n".join(f"file '{Path(p).as_posix()}'" for p in segs), encoding="utf-8")
    out = ROOT / tl["output_filename"]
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
