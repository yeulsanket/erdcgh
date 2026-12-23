"""
AI WITH SANKET — Decision Tree Instagram Reel Renderer (1080x1920 @ 30fps)
"""
import argparse, json, subprocess, time
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path
import imageio_ffmpeg
from playwright.sync_api import sync_playwright

EP_DIR = Path(__file__).resolve().parent
ROOT = EP_DIR.parent.parent
SCENE_HTML = EP_DIR / "dt_scene.html"
TIMELINE_PATH = EP_DIR / "audio" / "timeline_dt.json"
AUDIO_PATH = EP_DIR / "audio" / "final_master_dt.wav"
PREVIEW_DIR = EP_DIR / "previews"
SEG_DIR = EP_DIR / "segments"
CHROME_PATH = r"C:\Program Files\Google\Chrome\Application\chrome.exe"
FFMPEG = imageio_ffmpeg.get_ffmpeg_exe()


def init_page(pw, tl):
    kw = {"headless": True, "args": ["--disable-gpu-sandbox","--no-sandbox","--disable-dev-shm-usage","--allow-file-access-from-files","--force-device-scale-factor=1"]}
    if Path(CHROME_PATH).exists(): kw["executable_path"] = CHROME_PATH
    b = pw.chromium.launch(**kw)
    p = b.new_page(viewport={"width":1080,"height":1920}, device_scale_factor=1)
    p.goto(SCENE_HTML.as_uri(), wait_until="load")
    p.evaluate("tl => { window.TIMELINE = tl; window.renderAt(0.0); }", tl)
    return b, p


def render_previews(tl):
    PREVIEW_DIR.mkdir(parents=True, exist_ok=True)
    m = {s["id"]: s for s in tl["scenes"]}; lp = lambda a,b,u: a + (b-a)*u
    samples = [
        ("01_hook", lp(m["d1_hook"]["start"], m["d1_hook"]["end"], 0.18)),
        ("02_tree", lp(m["d1_hook"]["start"], m["d1_hook"]["end"], 0.72)),
        ("03_trace", lp(m["d2_trace"]["start"], m["d2_trace"]["end"], 0.86)),
        ("04_gini_chaos", lp(m["d3_gini"]["start"], m["d3_gini"]["end"], 0.28)),
        ("05_gini_pure", lp(m["d3_gini"]["start"], m["d3_gini"]["end"], 0.76)),
        ("06_overfit", lp(m["d4_overfit"]["start"], m["d4_overfit"]["end"], 0.36)),
        ("07_prune", lp(m["d4_overfit"]["start"], m["d4_overfit"]["end"], 0.82)),
        ("08_uses", lp(m["d5_outro"]["start"], m["d5_outro"]["end"], 0.36)),
        ("09_cta", lp(m["d5_outro"]["start"], m["d5_outro"]["end"], 0.82)),
    ]
    with sync_playwright() as pw:
        b, p = init_page(pw, tl)
        for name, ts in samples:
            p.evaluate("t => window.renderAt(t)", ts)
            out = PREVIEW_DIR / f"{name}.png"; p.screenshot(path=str(out), type="png"); print(f"  QA: {out.name} (t={ts:.2f}s)")
        b.close()


def render_seg(args):
    idx, f0, f1, seg_path, tl = args; fps = tl["fps"]
    proc = subprocess.Popen([FFMPEG,"-y","-hide_banner","-loglevel","error","-f","image2pipe","-vcodec","mjpeg","-framerate",str(fps),"-i","-","-c:v","libx264","-preset","veryfast","-crf","18","-pix_fmt","yuv420p","-r",str(fps),seg_path], stdin=subprocess.PIPE)
    t0 = time.time(); cnt = f1 - f0
    with sync_playwright() as pw:
        b, p = init_page(pw, tl)
        for fi in range(f0, f1):
            p.evaluate("t => window.renderAt(t)", fi / fps)
            proc.stdin.write(p.screenshot(type="jpeg", quality=90))
            done = fi - f0 + 1
            if done % 100 == 0 or done == cnt:
                print(f"  [W{idx}] {done}/{cnt} ({done/max(0.1,time.time()-t0):.1f} fps)", flush=True)
        b.close()
    proc.stdin.close()
    if proc.wait() != 0: raise RuntimeError(f"Seg {idx} failed")
    return seg_path


def render_full(tl, workers=3):
    SEG_DIR.mkdir(parents=True, exist_ok=True)
    n = tl["total_frames"]; ch = (n + workers - 1) // workers
    tasks = [(w, w*ch, min(n, (w+1)*ch), str(SEG_DIR / f"seg_{w}.mp4"), tl) for w in range(workers) if w*ch < n]
    print(f"Rendering Decision Tree Reel: {n} frames ({tl['total_duration']:.2f}s @ 30fps, 1080x1920)...")
    t0 = time.time()
    with ProcessPoolExecutor(max_workers=len(tasks)) as ex:
        segs = list(ex.map(render_seg, tasks))
    ct = SEG_DIR / "concat.txt"; ct.write_text("\n".join(f"file '{Path(p).as_posix()}'" for p in segs), encoding="utf-8")
    out = ROOT / tl["output_filename"]
    res = subprocess.run([FFMPEG,"-y","-hide_banner","-loglevel","error","-f","concat","-safe","0","-i",str(ct),"-i",str(AUDIO_PATH),"-c:v","copy","-c:a","aac","-b:a","192k","-ar","48000","-ac","2","-movflags","+faststart","-shortest",str(out)], capture_output=True, text=True)
    if res.returncode != 0: raise RuntimeError(res.stderr)
    print(f"\nDONE! {out} ({out.stat().st_size/(1024*1024):.1f} MB) in {time.time()-t0:.1f}s")


if __name__ == "__main__":
    ap = argparse.ArgumentParser(); ap.add_argument("--preview", action="store_true"); ap.add_argument("--workers", type=int, default=3)
    a = ap.parse_args(); tl = json.loads(TIMELINE_PATH.read_text(encoding="utf-8"))
    render_previews(tl) if a.preview else render_full(tl, a.workers)
