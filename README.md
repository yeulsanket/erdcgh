# AI with Sanket — Visual ML & DL Lab + Studio

Learn Machine Learning and Deep Learning algorithms visually and in depth — built with **React + Vite + Canvas2D + KaTeX**, plus a deterministic **Playwright + FFmpeg** brand video studio.

## 1. Interactive React Website (`ai-with-sanket/`)

19 live in-browser visual simulations spanning:

- **ML · Supervised Learning (8):** Linear Regression, Logistic Regression, K-Nearest Neighbors, Decision Tree, Random Forest, Support Vector Machine, Gaussian Naive Bayes, Gradient Boosting
- **ML · Unsupervised & Geometry (3):** K-Means Clustering, DBSCAN, PCA
- **DL · Neural Foundations (3):** Perceptron & Activations, MLP & Backpropagation, Optimizers Race (SGD / Momentum / RMSProp / Adam)
- **DL · Modern Architectures (5):** CNN & Convolution, RNN & LSTM Gates, Transformer Self-Attention, Autoencoder & Latent Space, GAN Minimax Game

Every algorithm includes:
- Live interactive simulation (Canvas2D / SVG)
- Visual intuition & step-by-step walkthrough
- Real KaTeX equations
- Syntax-highlighted from-scratch Python / NumPy code
- Strengths, limitations, real-world use cases & mastery tracking (`localStorage` + `Ctrl+K` search)

### Run Locally
```bash
cd ai-with-sanket
npm install
npm run dev
```

## 2. Brand Launch Introduction Video

- **`AI_With_Sanket_Brand_Launch.mp4`** — `1920×1080` 30fps widescreen launch film (`78s`, H.264 + 48kHz stereo AAC, `-14 LUFS`)
- Source pipeline: `episodes/brand_launch/` (`build_audio.py`, `scene.html`, `render_video.py`)

```bash
python episodes/brand_launch/build_audio.py
python episodes/brand_launch/render_video.py --workers 4
```

## 3. Repository Contents

- `ai-with-sanket/` — Interactive React learning platform
- `src/` — Shared video synthesis, music/SFX, and rendering pipeline
- `episodes/` — Episode scripts, HTML/Canvas motion scenes, and timeline configs
- `assets/voice_profile/` & `assets/images/` — Locked brand voice profile & visuals
- `*.mp4` & `*.png` — Rendered AI with Sanket videos & thumbnails
