# 05 — MUSIC, SOUND DESIGN, COLOR GRADING & EDITING TIMELINE

---

## 1. Musical Score Direction (Original / Licensed Ambient Documentary)

- **Key**: D Minor → resolving to open D Major 9th / suspended 5th in Scene 6
- **Tempo**: **92 BPM** subtle pulse (allows natural 24 fps documentary cuts every ~2–4 seconds on half-bars/bars)
- **Instrumentation**: Deep analog sub-bass drone, intimate muted felted piano, brushed metallic glass marimba/mallet harmonics, warm low orchestral cellos/violas (NO booming Hans Zimmer trailers, NO upbeat corporate stock ukulele).

| Act | Timecode | Dynamic Level | Stem Elements | Emotional Arc |
|---|---|---|---|---|
| **S1 Hook** | 00:00 – 00:10 | −20 dBFS (under VO) | Deep sub drone + distant glass resonance + subtle bass pulse hit at 00:05.1 | Mystery & surprise |
| **S2 Problem** | 00:10 – 00:30 | −22 dBFS | Sparse felted piano motif enters at 00:16, quiet urban texture | Relatable curiosity |
| **S3 Mechanism** | 00:30 – 00:55 | −18 dBFS → swell | Rhythmic plucked synth pulse enters cleanly on stylus tap (00:34.0) + shimmering harmonic glass chord | Clarity & awe |
| **S4 Hidden Insight** | 00:55 – 01:20 | −17 dBFS → dip | Full sub + cello swell at 97% monolith reveal (00:55.5); drops sparse & hollow on repayment erasure (01:13.6) | Scale & eerie fascination |
| **S5 Real World** | 01:20 – 01:45 | −18 dBFS | Warm acoustic-hybrid pulse enters over Mumbai sunrise, gently taut on steel ceiling (01:32), calm click on dial (01:39) | Momentum & balance |
| **S6 Conclusion** | 01:45 – 02:00 | −16 dBFS → −∞ | Intimate warm low strings + shimmering sustained harmonic resolving cleanly to black | Thoughtful permanence |

---

## 2. Synchronized SFX Cue Sheet

| Timecode | Shot | Sound Effect Description | Sync Trigger | Level |
|---|---|---|---|---|
| `00:00.2` | S01 | Heavy hydraulic pneumatic hiss + metallic vault wheel unlatch | Vault door seam cracks | −12 dB |
| `00:02.4` | S01 | Deep resonant steel door hinge groan | Door hits mid-arc | −16 dB |
| `00:05.1` | S02 | Soft hollow cavernous reverse-reverb whoosh | "almost none" vault reveal | −14 dB |
| `00:07.0` | S03 | Crisp subtle cotton banknote rustle + deep muted sub impact | Macro cash beam hold | −15 dB |
| `00:10.5` | S04 | Subtle leather Chelsea boot footsteps on damp stone + distant London bus | Arjun walking | −24 dB |
| `00:14.0` | S05 | Soft muffled glass door latch + subtle leather chair creak | Sitting in ENV-02 | −26 dB |
| `00:17.2` | S06 | Crisp quiet paper folder shift | Arjun reads offer | −26 dB |
| `00:34.0` | S10→S11 | **Hero SFX**: Crisp capacitive glass tap + pure crystalline chime + warm sub bloom | Elena stylus hits tablet | −10 dB |
| `00:39.0` | S12 | Subtle precision machined glass lock click | Asset column stabilizes | −18 dB |
| `00:43.0` | S13 | Delicate ascending glass harmonic shimmer | Deposit gold bars stack | −18 dB |
| `00:55.2` | S16 | Deep wide-hall architectural sub boom + subtle wind shimmer | Monolith 97% reveal | −11 dB |
| `01:02.8` | S17 | Single crisp brass coin clink echoing faintly in stone atrium | Tiny 3% cash pedestal | −17 dB |
| `01:07.5` | S18 | Clean soft laptop trackpad click | Arjun clicks mortgage pay | −20 dB |
| `01:13.6` | S19 | Reverse crystalline hush + soft fine-sand dissipation sweep | Coral slice erases | −13 dB |
| `01:20.2` | S21 | Warm distant Mumbai traffic & faint morning breeze wash | BKC aerial fade-in | −25 dB |
| `01:24.8` | S22 | Soft steel oven latch clank + gentle coffee steam hiss | Bakery expansion reveal | −23 dB |
| `01:33.5` | S24 | Heavy muted steel hydraulic clamp thud | Capital ceiling stops columns | −12 dB |
| `01:39.0` | S25 | Crisp Swiss-watch horological metallic detent click | RBI/Policy dial shifts | −14 dB |
| `01:46.2` | S27 | Deep soft vault door seal thump (quieter mirror of S01) | Vault closes smoothly | −15 dB |
| `01:57.5` | S30 | Single pure sustained harmonic glass tail fading cleanly to silence | End card hold | −18 dB → −∞ |

---

## 3. Mix & Loudness Targets (Broadcast / YouTube 4K)

- **Integrated Loudness**: **−14.0 LUFS** (±0.5 LUFS)
- **True Peak Ceiling**: **−1.0 dBTP**
- **Voiceover Track**: High-pass filter at 80 Hz, gentle warm compression (3:1, −18 dB threshold), light de-esser around 6–7 kHz, dry-forward presence peaking −6 to −3 dBFS.
- **Music Ducking**: Sidechain duck −4 dB smoothly (attack 120 ms, release 600 ms) whenever VO is active so every syllable stays effortlessly intelligible on phone speakers.
- **Dialogue-to-Ambience Separation**: Keep environmental beds low (−24 to −30 dBFS) and roll off 1.5–4 kHz slightly so beds never fight narration clarity.

---

## 4. Color Grading Blueprint (DaVinci Resolve / ACEScct)

- **Base Show LUT Feel**: Modern prestige doc — gentle Kodak 2383 subtle toe rolloff, restrained saturation (92% global, rich gold/amber mid-highs, cool slate-cyan shadows).
- **Act-by-Act Contrast Notes**:
  - **Scene 1 (Vault Hook)**: High dynamic contrast, deep clean blacks (`#0B0F14`), sparkling amber speculars (`#E09F5A`).
  - **Scene 2 (London Intro & Room)**: Slightly cooler desaturated slate-blue shadows, natural warm healthy olive skin tone preserved via vectorscope skin-line check on Arjun.
  - **Scene 3 (Loans Create Deposits)**: Allow champagne-gold (`#E2B969`) glow bloom (Resolve Halation / soft glow threshold 0.85, strength 0.12) to lift warm bounce onto Arjun's & Elena's faces naturally.
  - **Scene 4 (97% / Erasure)**: Monumental cool obsidian contrast; desaturate coral (`#D46A5B`) slightly so it feels architectural, never alarmist red.
  - **Scene 5 (Mumbai BKC)**: Shift white balance slightly warmer (+250K equivalent) during BKC/bakery shots for vibrant human warmth before cooling back for the steel Capital Ceiling & RBI Dial.
  - **Scene 6 (Finale)**: Rich serene twilight indigo-blue shadows (`#132234`) contrasted with crisp warm practical window gold.

---

## 5. Subtitle & On-Screen Typography Specs

- **Font**: `Inter` Medium (or `Satoshi` Medium / `DM Sans` Medium)
- **Size (at 3840×2160 4K)**: 86–92 px (equivalent to ~43–46 px at 1080p)
- **Color**: Crisp off-white (`#F5F4F0`) with subtle soft drop shadow (`#000000` @ 65%, blur 14px, offset Y +4px) — **NO chunky black rectangular caption boxes**.
- **Accent Highlight Color**: Champagne Gold (`#E2B969`) only for max 1–2 key words per frame (optional burned-in version; keep standard SRT clean white for YouTube CC).
- **Safe Placement**: Bottom center margin **160 px above lower frame edge** (4K) so it never overlaps YouTube scrub bar or character chins/faces.
- **On-Screen Data Callouts (Post Graphics)**: Keep razor-thin 2px hairline rules in `#E2B969` or `#63B8D8`, crisp micro-caps tracking +120, placed strictly in negative space (never crossing eyes/faces).

---

## 6. NLE Track Layout (Premiere Pro / DaVinci Resolve)

| Track | Content | Notes |
|---|---|---|
| **V4** | Burned-in subtle key phrase callouts & lower-thirds | Clean vector After Effects / Fusion MOGRTs |
| **V3** | Subtle film grain overlay (4K 35mm fine grain @ 15% Soft Light) | Ties all 30 CGI shots into unified film texture |
| **V2** | Post-composited geometric 3D UI overlays & End Slate (S30) | Never rely on AI video text |
| **V1** | Primary 30 video clips (S01 – S30, 3840×2160 @ 24 fps) | Cross-dissolves only where noted (S20→S21, S26→S27, S29→S30); crisp hard cuts elsewhere |
| **A1** | Narration VO (`01_narration_script.md`) | Mono, center-panned, −14 LUFS target |
| **A2** | Music Score (D Minor 92 BPM) | Stereo, sidechain ducked to A1 |
| **A3** | Hard Synced SFX (Vault, Stylus Tap, Chimes, Dial Click) | Stereo, crisp transients |
| **A4** | Ambient Beds (London Plaza, Room Tone, Atrium Reverb, Mumbai Café) | Stereo, smooth 8-frame crossfades at cuts |
| **ST1** | Closed Captions (`06_subtitles.srt`) | Exported sidecar SRT + optional styled burn-in |
