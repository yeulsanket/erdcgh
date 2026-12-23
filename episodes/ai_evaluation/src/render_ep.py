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


def init_page(pw, timeline: dict):
    browser = pw.chromium.launch(
        executable_path=CHROME_PATH,
        headless=True,
        args=["--disable-gpu-sandbox", "--no-sandbox", "--disable-dev-shm-usage", "--allow-file-access-from-files", "--force-device-scale-factor=1"],
    )
    page = browser.new_page(viewport={"width": 1080, "height": 1920}, device_scale_factor=1)
    page.goto(SCENE_HTML.as_uri(), wait_until="load")
    page.evaluate("""() => Promise.all(Array.from(document.images).map(img => img.complete ? Promise.resolve() : new Promise(r => { img.onload = r; img.onerror = r; })))""")
    page.evaluate("tl => { window.TIMELINE = tl; window.renderAt(0.0); }", timeline)
    return browser, page


def render_previews(timeline: dict) -> None:
    PREVIEW_DIR.mkdir(parents=True, exist_ok=True)
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    sm = {s["id"]: s for s in timeline["scenes"]}
    samples = [
        ("01_hook_demo", sm["s1_hook"]["start"] + 2.5),
        ("02_hook_fail", sm["s1_hook"]["start"] + 7.2),
        ("03_vibe_fail", sm["s2_vibe_fail"]["start"] + 5.5),
        ("04_enter_eval", sm["s3_enter_eval"]["start"] + 3.5),
        ("05_golden_set", sm["s4_golden_set"]["start"] + 5.2),
        ("06_fast_checks", sm["s5_fast_checks"]["start"] + 4.8),
        ("07_metrics", sm["s6_core_metrics"]["start"] + 7.5),
        ("08_judge", sm["s7_judge"]["start"] + 4.2),
        ("09_regression", sm["s8_regression"]["start"] + 5.0),
        ("10_outro", sm["s9_outro"]["start"] + 3.5),
    ]
    with sync_playwright() as pw:
        browser, page = init_page(pw, timeline)
        for name, ts in samples:
            page.evaluate("t => window.renderAt(t)", ts)
            page.screenshot(path=str(PREVIEW_DIR / f"{name}.png"), type="png")
            print(f"  Preview: {name}.png (t={ts:.2f}s)")
        # Render thumbnail
        page.goto(THUMB_HTML.as_uri(), wait_until="load")
        page.wait_for_timeout(150)
        thumb_out = OUT_DIR / "AI_With_Sanket_Evaluation_Of_AI_Thumbnail.png"
        page.screenshot(path=str(thumb_out), type="png")
        print(f"  Thumbnail: {thumb_out.name}")
        browser.close()


def render_segment(args: tuple[int, int, int, str, dict]) -> str:
    idx, f0, f1, seg_p, timeline = args
    fps = timeline["fps"]
    cmd = [
        FFMPEG, "-y", "-hide_banner", "-loglevel", "error",
        "-f", "image2pipe", "-vcodec", "mjpeg", "-framerate", str(fps), "-i", "-",
        "-c:v", "libx264", "-preset", "veryfast", "-crf", "18",
        "-pix_fmt", "yuv420p", "-r", str(fps), seg_p,
    ]
    proc = subprocess.Popen(cmd, stdin=subprocess.PIPE)
    t0 = time.time()
    count = f1 - f0
    with sync_playwright() as pw:
        browser, page = init_page(pw, timeline)
        for fi in range(f0, f1):
            page.evaluate("t => window.renderAt(t)", fi / fps)
            proc.stdin.write(page.screenshot(type="jpeg", quality=93))
            done = fi - f0 + 1
            if done % 150 == 0 or done == count:
                print(f"  [Worker {idx}] {done}/{count} frames ({done/max(0.1, time.time()-t0):.1f} fps)", flush=True)
        browser.close()
    proc.stdin.close()
    if proc.wait() != 0:
        raise RuntimeError(f"Segment {idx} failed")
    return seg_p


def render_full(timeline: dict, workers: int = 4) -> None:
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    SEG_DIR.mkdir(parents=True, exist_ok=True)
    total = timeline["total_frames"]
    chunk = (total + workers - 1) // workers
    tasks = [(wi, wi * chunk, min(total, (wi + 1) * chunk), str(SEG_DIR / f"seg_{wi}.mp4"), timeline)
             for wi in range(workers) if wi * chunk < total]
    t0 = time.time()
    print(f"Rendering {total} frames ({timeline['total_duration']:.2f}s @ {timeline['fps']} fps) across {len(tasks)} workers...")
    with ProcessPoolExecutor(max_workers=len(tasks)) as ex:
        segs = list(ex.map(render_segment, tasks))
    concat_txt = SEG_DIR / "concat.txt"
    concat_txt.write_text("\n".join(f"file '{Path(p).resolve().as_posix()}'" for p in segs), encoding="utf-8")
    final_mp4 = OUT_DIR / timeline["meta"]["output_filename"]
    subprocess.run([
        FFMPEG, "-y", "-hide_banner", "-loglevel", "error",
        "-f", "concat", "-safe", "0", "-i", str(concat_txt),
        "-i", str(AUDIO_PATH),
        "-c:v", "copy", "-c:a", "aac", "-b:a", "192k", "-ar", "48000", "-ac", "2",
        "-movflags", "+faststart", "-shortest", str(final_mp4),
    ], check=True)
    shutil.copy2(final_mp4, PROJECT_ROOT / timeline["meta"]["output_filename"])
    mb = final_mp4.stat().st_size / (1024 * 1024)
    print(f"DONE! {final_mp4} ({mb:.1f} MB) in {time.time()-t0:.1f}s")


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
