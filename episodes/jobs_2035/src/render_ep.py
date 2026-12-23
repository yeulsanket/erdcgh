import argparse
import json
import shutil
import subprocess
import time
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path

import imageio_ffmpeg
from playwright.sync_api import sync_playwright

EP_ROOT = Path(__file__).resolve().parent.parent
PROJECT_ROOT = EP_ROOT.parent.parent
SCENE_HTML = EP_ROOT / "src" / "scene.html"
THUMB_HTML = EP_ROOT / "src" / "thumbnail.html"
TIMELINE_PATH = EP_ROOT / "assets" / "audio" / "timeline.json"
AUDIO_PATH = EP_ROOT / "assets" / "audio" / "final_master_audio.wav"
OUT_DIR = PROJECT_ROOT / "output"
PREVIEW_DIR = EP_ROOT / "renders" / "previews"
SEG_DIR = EP_ROOT / "renders" / "segments"
CHROME_PATH = r"C:\Program Files\Google\Chrome\Application\chrome.exe"
FFMPEG = imageio_ffmpeg.get_ffmpeg_exe()


def init_page(pw, tl: dict):
    browser = pw.chromium.launch(
        executable_path=CHROME_PATH, headless=True,
        args=["--disable-gpu-sandbox", "--no-sandbox", "--disable-dev-shm-usage", "--allow-file-access-from-files", "--force-device-scale-factor=1"],
    )
    page = browser.new_page(viewport={"width": 1080, "height": 1920}, device_scale_factor=1)
    page.goto(SCENE_HTML.as_uri(), wait_until="load")
    page.evaluate("""() => Promise.all(Array.from(document.images).map(img => img.complete ? Promise.resolve() : new Promise(r => { img.onload = r; img.onerror = r; })))""")
    page.evaluate("tl => { window.TIMELINE = tl; window.renderAt(0.0); }", tl)
    return browser, page


def render_previews(tl: dict):
    PREVIEW_DIR.mkdir(parents=True, exist_ok=True)
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    with sync_playwright() as pw:
        browser, page = init_page(pw, tl)
        for idx, sc in enumerate(tl["scenes"]):
            ts = sc["start"] + (sc["end"] - sc["start"]) * 0.68
            page.evaluate("t => window.renderAt(t)", ts)
            out_p = PREVIEW_DIR / f"{idx:02d}_{sc['id']}.png"
            page.screenshot(path=str(out_p), type="png")
            print(f"  Preview: {out_p.name} (t={ts:.2f}s)")
        page.goto(THUMB_HTML.as_uri(), wait_until="load")
        page.wait_for_timeout(150)
        thumb = OUT_DIR / "AI_With_Sanket_Job_Roles_2035_Thumbnail.png"
        page.screenshot(path=str(thumb), type="png")
        print(f"  Thumbnail: {thumb.name}")
        browser.close()


def render_segment(args):
    idx, f0, f1, seg_p, tl = args
    fps = tl["fps"]
    proc = subprocess.Popen([
        FFMPEG, "-y", "-hide_banner", "-loglevel", "error",
        "-f", "image2pipe", "-vcodec", "mjpeg", "-framerate", str(fps), "-i", "-",
        "-c:v", "libx264", "-preset", "veryfast", "-crf", "18",
        "-pix_fmt", "yuv420p", "-r", str(fps), seg_p,
    ], stdin=subprocess.PIPE)
    t0, count = time.time(), f1 - f0
    with sync_playwright() as pw:
        browser, page = init_page(pw, tl)
        for fi in range(f0, f1):
            page.evaluate("t => window.renderAt(t)", fi / fps)
            proc.stdin.write(page.screenshot(type="jpeg", quality=93))
            done = fi - f0 + 1
            if done % 150 == 0 or done == count:
                print(f"  [Worker {idx}] {done}/{count} ({done/max(0.1, time.time()-t0):.1f} fps)", flush=True)
        browser.close()
    proc.stdin.close()
    if proc.wait() != 0:
        raise RuntimeError(f"Segment {idx} failed")
    return seg_p


def render_full(tl: dict, workers: int = 4):
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    SEG_DIR.mkdir(parents=True, exist_ok=True)
    total = tl["total_frames"]
    chunk = (total + workers - 1) // workers
    tasks = [(w, w*chunk, min(total, (w+1)*chunk), str(SEG_DIR / f"seg_{w}.mp4"), tl) for w in range(workers) if w*chunk < total]
    t0 = time.time()
    print(f"Rendering {total} frames ({tl['total_duration']:.2f}s @ {tl['fps']} fps) across {len(tasks)} workers...")
    with ProcessPoolExecutor(max_workers=len(tasks)) as ex:
        segs = list(ex.map(render_segment, tasks))
    concat_txt = SEG_DIR / "concat.txt"
    concat_txt.write_text("\n".join(f"file '{Path(p).resolve().as_posix()}'" for p in segs), encoding="utf-8")
    final_mp4 = OUT_DIR / tl["meta"]["output_filename"]
    subprocess.run([
        FFMPEG, "-y", "-hide_banner", "-loglevel", "error",
        "-f", "concat", "-safe", "0", "-i", str(concat_txt),
        "-i", str(AUDIO_PATH),
        "-c:v", "copy", "-c:a", "aac", "-b:a", "192k", "-ar", "48000", "-ac", "2",
        "-movflags", "+faststart", "-shortest", str(final_mp4),
    ], check=True)
    shutil.copy2(final_mp4, PROJECT_ROOT / tl["meta"]["output_filename"])
    print(f"DONE! {final_mp4} ({final_mp4.stat().st_size/(1024*1024):.1f} MB) in {time.time()-t0:.1f}s")


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("--preview", action="store_true")
    ap.add_argument("--workers", type=int, default=4)
    a = ap.parse_args()
    tl = json.loads(TIMELINE_PATH.read_text(encoding="utf-8"))
    render_previews(tl) if a.preview else render_full(tl, a.workers)
