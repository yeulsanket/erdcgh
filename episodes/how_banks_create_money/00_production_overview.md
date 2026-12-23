# EPISODE 01 — PRODUCTION OVERVIEW: *How Banks Actually Create Money*

> **Series**: Photorealistic 3D Economics & Finance Documentary Series  
> **Runtime**: 120 seconds (2:00 exact)  
> **Format**: 16:9 Widescreen, 4K (3840 × 2160), 24 fps target  
> **Language**: International English  
> **Target Audience**: 18–45 years (global — UK, India, US, and international viewers)

> [!IMPORTANT]
> **Production Status Transparency**  
> Direct 4K video rendering is **not** available natively in this environment, so **no MP4/MOV video file has been rendered**. Everything else in the master prompt workflow—verified topic research, complete 120-second narration script, immutable 3D character & environment bible, 30-shot storyboard, 30 copy-paste-ready UE5/AI-video prompts, sound design & NLE editing timeline, frame-accurate SRT subtitle file, YouTube SEO & thumbnail package, and generated photorealistic 3D CGI reference images—has been created and is ready for immediate production in Unreal Engine 5 / Veo / Seedance / Runway / Kling + DaVinci Resolve or Premiere Pro.

---

## 1. Deliverable Inventory

| # | Deliverable | File | Status |
|---|---|---|---|
| 1 | Research & Production Overview | [00_production_overview.md](./00_production_overview.md) | Complete |
| 2 | Complete 120s Narration Script | [01_narration_script.md](./01_narration_script.md) | Complete |
| 3 | Character & Environment Bible | [02_character_and_environment_bible.md](./02_character_and_environment_bible.md) | Complete |
| 4 | Detailed 120s Storyboard (6 Acts, 30 Shots) | [03_storyboard_120s.md](./03_storyboard_120s.md) | Complete |
| 5 | Scene-by-Scene 3D / Video Generation Prompts (30 Shots) | [04_scene_3d_prompts.md](./04_scene_3d_prompts.md) | Complete |
| 6 | Music, Sound Design, Grading & Editing Timeline | [05_sound_design_and_editing_timeline.md](./05_sound_design_and_editing_timeline.md) | Complete |
| 7 | Frame-Accurate Subtitles (SRT) | [06_subtitles.srt](./06_subtitles.srt) | Complete |
| 8 | Thumbnails, Titles, Description & SEO Package | [07_youtube_package_and_thumbnails.md](./07_youtube_package_and_thumbnails.md) | Complete |
| 9 | Generated 3D CGI Reference Images | `./assets/references/` (7 JPG keyframes & character sheets) | Generating / Saved |

---

## 2. Verified Economic Research Foundation

All factual claims in the narration script and 3D data visualizations are grounded in central bank publications:

1. **Bank of England — *Money Creation in the Modern Economy* (Quarterly Bulletin, 2014 Q1; McLeay, Radia & Thomas)**
   - **Core principle**: Commercial banks do **not** simply wait for savers to drop cash in the vault and then lend out those exact coins/notes. **Loans create deposits.**
   - When a commercial bank approves a loan (e.g., a mortgage or business expansion loan), it simultaneously creates an asset on its balance sheet (the loan owed by the borrower) and a matching liability (a brand-new electronic deposit credited to the borrower's account). At that moment, **new broad money enters the economy**.
   - **Money destruction**: When a borrower **repays** principal on a loan, that electronic deposit disappears from the money supply—repaying debt destroys money.
   - **Money supply breakdown (UK context)**:
     - **Money held by the public**: Roughly **97%** is electronic bank deposits created by commercial banks; only **~3%** is physical banknotes and coins printed/minted by the central bank.
     - **Total central-plus-commercial balance-sheet view** (Bank of England educational explainer): ~**79–80%** commercial bank deposits, ~**18%** central bank reserves (electronic interbank settlement money), and ~**3%** physical cash.
   - **Reserve myth debunked**: In the UK, the Bank of England does **not** impose a binding statutory reserve ratio restricting individual loans in advance.
   - **Actual limits on bank money creation**:
     1. Credit demand from creditworthy borrowers.
     2. Bank profitability and competition.
     3. Regulatory **capital adequacy requirements** (e.g., Basel III/IV cushions for potential loan losses) and liquidity rules.
     4. **Central bank policy interest rates** (e.g., Bank of England Bank Rate, RBI Repo Rate), which alter the price of credit and borrowing appetite.

2. **Reserve Bank of India (RBI) — Contrasting Emerging/Hybrid Liquidity Tools (December 2026 Verified)**
   - While Indian commercial banks likewise create broad money by extending credit/loans, the RBI actively retains direct quantitative liquidity tools under the RBI Act, 1934:
     - **Cash Reserve Ratio (CRR)**: **3.0%** of scheduled banks' Net Demand and Time Liabilities (NDTL), with minimum daily maintenance at **90%** (effective December 1, 2026, following a temporary 99% rule in October 2026).
     - **Statutory Liquidity Ratio (SLR)**: Mandatory holdings in liquid government securities alongside the policy Repo Rate.
   - Including both London (BoE) and Mumbai (RBI) gives the documentary authentic international appeal without overwhelming viewers with jargon.

---

## 3. Master Narrative Arc (120 Seconds)

| Act | Timecode | Duration | Story Function | Key Visual Metaphor |
|---|---|---|---|---|
| **Scene 1** | 00:00 – 00:10 | 10 s | Cinematic Hook | Giant bank vault opens—and holds almost no cash (only a tiny ~3% pedestal). |
| **Scene 2** | 00:10 – 00:30 | 20 s | Relatable Problem | Arjun gets approved for a £250,000 home loan and checks if a vault drawer actually empties. |
| **Scene 3** | 00:30 – 00:55 | 25 s | Core Mechanism | **Loans Create Deposits**: double-entry balance pillars rise simultaneously from zero above the glass table. |
| **Scene 4** | 00:55 – 01:20 | 25 s | Hidden Insight | The **~97% vs ~3%** public money illusion, plus UK vs India (RBI 3% CRR) real-world reality and the hidden **repayment = deletion** rule. |
| **Scene 5** | 01:20 – 01:45 | 25 s | Real-World Consequences | Vikram's Mumbai bakery expands using bank credit; credit ripples across wages, suppliers, and prices; central bank interest rate dial slows overheating. |
| **Scene 6** | 01:45 – 02:00 | 15 s | Powerful Conclusion | Twilight skyline linking London & Mumbai—money isn't buried gold; it's a living network of trust, promises, and repayment. |

---

## 4. Recommended Pipeline to Render the Final Video

1. **Pre-Vis & Consistency Lock**: Load the generated reference JPGs in `./assets/references/` as image-reference / character-lock inputs (`--cref` / Ingredients / First-Frame-Last-Frame / MetaHuman DNA).
2. **Generate 30 Clips**: Use the shot prompts in [04_scene_3d_prompts.md](./04_scene_3d_prompts.md) in Veo 3, Seedance, Kling, Runway Gen-4, or render natively via Unreal Engine 5.4 Sequencer + MetaHuman.
3. **Voiceover Synthesis / Recording**: Record a warm, authoritative documentary narrator using [01_narration_script.md](./01_narration_script.md) (target pacing ~145 WPM, −14 LUFS).
4. **Edit & Mix**: Follow the exact track layout, SFX syncs, LUTs, and transitions in [05_sound_design_and_editing_timeline.md](./05_sound_design_and_editing_timeline.md).
5. **Captions & Polish**: Import [06_subtitles.srt](./06_subtitles.srt) into DaVinci Resolve / Premiere Pro; style per specs so overlays never obscure faces.
6. **Publish**: Apply titles, thumbnails, description, chapters, and SEO tags from [07_youtube_package_and_thumbnails.md](./07_youtube_package_and_thumbnails.md).
