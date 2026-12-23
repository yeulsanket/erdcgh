export const DL_CONTENT = {
  perceptron: {
    intuition: [
      'Every massive frontier AI model — from image classifiers to billion-parameter LLMs — is built out of billions of copies of one tiny mathematical atom: the artificial neuron.',
      'It performs two dead-simple actions: (1) compute a weighted sum z = Σ wᵢxᵢ + b, and (2) pass z through a non-linear activation function f(z). Without that non-linearity, stacking 1,000 linear layers would mathematically collapse into ONE boring linear regression!',
      'Activations also determine how gradients flow backward during training: Sigmoid and Tanh flatten at the extremes (vanishing gradients), whereas ReLU and GELU keep gradients alive.',
    ],
    equations: [
      {
        label: 'Single Neuron Forward Pass',
        tex: 'z = \\sum_{i=1}^d w_i x_i + b, \\qquad a = f(z)',
        desc: 'Weights amplify/suppress inputs, bias shifts threshold, activation injects non-linearity.',
      },
      {
        label: 'Core Activations',
        tex: '\\text{ReLU}(z) = \\max(0, z), \\qquad \\sigma(z) = \\frac{1}{1+e^{-z}}, \\qquad \\tanh(z) = \\frac{e^z - e^{-z}}{e^z + e^{-z}}',
        desc: 'ReLU dominates hidden vision layers; GELU/Swish power modern Transformers.',
      },
      {
        label: 'GELU (Gaussian Error Linear Unit)',
        tex: '\\text{GELU}(z) = z \\cdot \\Phi(z) \\approx 0.5z\\!\\left(1 + \\tanh\\!\\left[\\sqrt{\\tfrac{2}{\\pi}}(z + 0.044715 z^3)\\right]\\right)',
        desc: 'Smooth probabilistic gating used inside GPT, BERT, and Vision Transformers.',
      },
    ],
    steps: [
      { title: 'Weight inputs', desc: 'Multiply each input signal xᵢ by its learned importance weight wᵢ.' },
      { title: 'Add bias shift', desc: 'Bias b shifts when the neuron decides to fire.' },
      { title: 'Activate non-linearly', desc: 'Apply f(z) to bend flat hyperplanes into expressive curves.' },
      { title: 'Check derivative f′(z)', desc: 'If f′(z) ≈ 0, learning freezes in that region (gradient saturation).' },
    ],
    code: `import numpy as np

def relu(z):      return np.maximum(0.0, z)
def d_relu(z):    return (z > 0).astype(float)

def sigmoid(z):   return 1.0 / (1.0 + np.exp(-z))
def d_sigmoid(z):
    s = sigmoid(z)
    return s * (1.0 - s)   # max derivative is only 0.25!

def gelu(z):
    return 0.5 * z * (1.0 + np.tanh(np.sqrt(2/np.pi) * (z + 0.044715 * z**3)))

def neuron_forward(x, w, b, activation=relu):
    z = np.dot(w, x) + b
    return z, activation(z)`,
    pros: [
      'Modular, GPU-friendly building block enabling arbitrary depth and width.',
      'ReLU reduces vanishing gradients and computes almost for free.',
      'Smooth variants (GELU/Swish) improve optimization in deep Transformers.',
    ],
    cons: [
      'Sigmoid/Tanh saturate rapidly, starving early layers of gradient signal.',
      'Standard ReLU neurons can "die" permanently if z < 0 for all inputs.',
      'A single perceptron alone cannot solve non-linear problems like XOR.',
    ],
    useCases: ['Every deep neural network layer', 'Linear gating & logits', 'Attention MLP feed-forward blocks'],
    takeaway: 'Toggle the derivative overlay on the activation plot: Sigmoid’s peak slope is only 0.25! Multiply 0.25 ten times across ten layers and your gradient shrinks to 0.00000095!',
  },

  mlp: {
    intuition: [
      'A Multi-Layer Perceptron (MLP) stacks layers of neurons together so earlier layers invent useful geometric features (edges, angles, curves) and deeper layers combine them into complex decision boundaries like XOR islands or interleaved spirals.',
      'Backpropagation isn’t magic — it is simply the Calculus Chain Rule executed efficiently in reverse! The network asks the final error: "How much did each weight contribute to this mistake?" and passes blame smoothly backward layer by layer.',
      'In our live browser simulator, you can literally watch weights thicken, flip sign (cyan = positive, rose = negative), and warp flat space to carve out spirals in real time!',
    ],
    equations: [
      {
        label: 'Layer-wise Forward Pass',
        tex: '\\mathbf{z}^{[l]} = W^{[l]}\\mathbf{a}^{[l-1]} + \\mathbf{b}^{[l]}, \\qquad \\mathbf{a}^{[l]} = f\\big(\\mathbf{z}^{[l]}\\big)',
        desc: 'Matrix multiply followed by elementwise non-linearity repeated L times.',
      },
      {
        label: 'Backpropagation Chain Rule',
        tex: '\\boldsymbol{\\delta}^{[l]} = \\big((W^{[l+1]})^\\top \\boldsymbol{\\delta}^{[l+1]}\\big) \\odot f\'\\!\\left(\\mathbf{z}^{[l]}\\right)',
        desc: 'Error signal δ propagates backward modulated by transpose weights and local activation slope.',
      },
      {
        label: 'Parameter Gradients',
        tex: '\\frac{\\partial \\mathcal{L}}{\\partial W^{[l]}} = \\boldsymbol{\\delta}^{[l]} (\\mathbf{a}^{[l-1]})^\\top, \\qquad \\frac{\\partial \\mathcal{L}}{\\partial \\mathbf{b}^{[l]}} = \\boldsymbol{\\delta}^{[l]}',
        desc: 'Outer product of downstream error and upstream activation gives every weight its update.',
      },
    ],
    steps: [
      { title: 'Random weight init', desc: 'Break symmetry using Xavier/He scaled random weights.' },
      { title: 'Forward pass', desc: 'Push coordinates (x, y) through hidden layers to get probability ŷ.' },
      { title: 'Compute loss', desc: 'Evaluate Binary Cross-Entropy against true class y.' },
      { title: 'Backward pass', desc: 'Apply chain rule to compute ∂L/∂W and ∂L/∂b for every layer.' },
      { title: 'Update & iterate', desc: 'Descend gradients repeatedly as the decision boundary bends into place!' },
    ],
    code: `import numpy as np

class TinyMLP:
    def __init__(self, in_dim=2, h=8):
        self.W1 = np.random.randn(h, in_dim) * np.sqrt(1 / in_dim)
        self.b1 = np.zeros((h, 1))
        self.W2 = np.random.randn(1, h) * np.sqrt(1 / h)
        self.b2 = np.zeros((1, 1))

    def step(self, X, y, lr=0.1):
        # Forward (X shape: 2 x n)
        z1 = self.W1 @ X + self.b1
        a1 = np.tanh(z1)
        z2 = self.W2 @ a1 + self.b2
        p  = 1 / (1 + np.exp(-z2))

        # Backprop (BCE + Sigmoid simplifies cleanly to p - y)
        n = X.shape[1]
        dz2 = (p - y) / n
        dW2, db2 = dz2 @ a1.T, dz2.sum(axis=1, keepdims=True)
        dz1 = (self.W2.T @ dz2) * (1 - a1 ** 2)
        dW1, db1 = dz1 @ X.T, dz1.sum(axis=1, keepdims=True)

        self.W1 -= lr * dW1; self.b1 -= lr * db1
        self.W2 -= lr * dW2; self.b2 -= lr * db2`,
    pros: [
      'Universal Function Approximator: can learn virtually any continuous boundary.',
      'Differentiable end-to-end — composes seamlessly with CNNs and Transformers.',
      'Automatic representation learning replaces hand-crafted polynomial features.',
    ],
    cons: [
      'Non-convex loss surface requires careful initialization and learning rate.',
      'Data-hungry and prone to overfitting small tabular datasets.',
      'Opaque black-box weights compared to linear models or shallow trees.',
    ],
    useCases: ['Feed-forward blocks inside Transformers', 'Tabular deep learning', 'Neural implicit fields (NeRF)', 'Robotics policy heads'],
    takeaway: 'Try switching the dataset to "Spiral" with just 2 hidden neurons, then bump it to 2 hidden layers of 8 neurons — you can literally SEE network capacity bending space!',
  },

  optimizers: {
    intuition: [
      'Picture dropping a blindfolded hiker onto a misty mountain range (the loss surface) and telling them to reach the lowest valley by feeling only the local slope.',
      'Vanilla SGD takes jagged tiny steps perpendicular to narrow canyons. Momentum gives the hiker a heavy bowling ball that builds speed along consistent slopes and dampens oscillations.',
      'RMSProp adapts step sizes individually per coordinate (shrinking wild directions, boosting flat ones). Adam combines BOTH Momentum AND RMSProp with bias correction — making it the default engine of modern Deep Learning!',
    ],
    equations: [
      {
        label: 'SGD with Momentum',
        tex: 'v_t = \\beta v_{t-1} + g_t, \\qquad \\theta_{t+1} = \\theta_t - \\alpha v_t',
        desc: 'Exponential velocity vector smooths zig-zag ravines and barrels across flat plateaus.',
      },
      {
        label: 'RMSProp Adaptive Scaling',
        tex: 's_t = \\beta_2 s_{t-1} + (1 - \\beta_2) g_t^2, \\qquad \\theta_{t+1} = \\theta_t - \\frac{\\alpha}{\\sqrt{s_t} + \\epsilon} g_t',
        desc: 'Divides each parameter update by the running RMS magnitude of its gradient.',
      },
      {
        label: 'Adam (Adaptive Moment Estimation)',
        tex: '\\hat{m}_t = \\frac{m_t}{1-\\beta_1^t}, \\quad \\hat{v}_t = \\frac{v_t}{1-\\beta_2^t}, \\quad \\theta_{t+1} = \\theta_t - \\frac{\\alpha \\hat{m}_t}{\\sqrt{\\hat{v}_t} + \\epsilon}',
        desc: 'Tracks bias-corrected 1st moment (direction) and 2nd moment (adaptive scale).',
      },
    ],
    steps: [
      { title: 'Evaluate gradient gₜ', desc: 'Compute slope (∂L/∂x, ∂L/∂y) at current coordinates.' },
      { title: 'Update moment buffers', desc: 'Accumulate exponential moving averages of gₜ and gₜ².' },
      { title: 'Bias correction', desc: 'Inflate early zero-initialized moments in Adam so step 1 is accurate.' },
      { title: 'Move parameter', desc: 'Step downhill and observe speed, overshoot, and valley settling.' },
    ],
    code: `import numpy as np

class Adam:
    def __init__(self, params_shape, lr=0.05, b1=0.9, b2=0.999, eps=1e-8):
        self.lr, self.b1, self.b2, self.eps = lr, b1, b2, eps
        self.m = np.zeros(params_shape)
        self.v = np.zeros(params_shape)
        self.t = 0

    def step(self, theta, grad):
        self.t += 1
        self.m = self.b1 * self.m + (1 - self.b1) * grad
        self.v = self.b2 * self.v + (1 - self.b2) * (grad ** 2)
        m_hat = self.m / (1 - self.b1 ** self.t)
        v_hat = self.v / (1 - self.b2 ** self.t)
        return theta - self.lr * m_hat / (np.sqrt(v_hat) + self.eps)`,
    pros: [
      'Adam converges blazingly fast across wildly scaled gradients and saddles.',
      'Momentum dramatically outperforms plain SGD inside narrow elongated ravines.',
      'Adaptive methods slash hyperparameter tuning pain during prototyping.',
    ],
    cons: [
      'Adam stores 2 extra state vectors per parameter (3× optimizer VRAM!).',
      'Momentum can overshoot sharp minima if learning rate is too high.',
      'Plain SGD + Cosine Decay sometimes generalizes slightly better in vision benchmarks.',
    ],
    useCases: ['AdamW for LLM pretraining & fine-tuning', 'SGD+Momentum for classic ResNet vision', 'RMSProp for reinforcement learning'],
    takeaway: 'Click right near the Saddle Point in our lab race — watch SGD stall awkwardly on the flat ridge while Momentum and Adam escape cleanly into the global valley!',
  },

  cnn: {
    intuition: [
      'Flattening a 1080×1080 photo into a raw vector throws away spatial geometry AND requires millions of weights on layer one alone. Convolutional Neural Networks (CNNs) solve both via local pattern detectors called Kernels (Filters).',
      'A tiny 3×3 matrix slides over every patch of the image, multiplying pixel values by kernel weights and summing them up. A vertical-edge kernel lights up brightly wherever dark meets bright vertically — regardless of WHERE in the image it appears!',
      'Early layers detect edges and corners; deeper layers combine those feature maps into textures, eyes, wheels, and full objects while Max Pooling shrinks spatial dimensions.',
    ],
    equations: [
      {
        label: '2D Discrete Convolution',
        tex: '(I * K)[i, j] = \\sum_{u=0}^{k-1} \\sum_{v=0}^{k-1} I[i+u,\\, j+v] \\cdot K[u, v]',
        desc: 'Elementwise dot product computed as filter K slides across image grid I.',
      },
      {
        label: 'Output Spatial Size Formula',
        tex: 'H_{\\text{out}} = \\left\\lfloor \\frac{H_{\\text{in}} + 2p - k}{s} \\right\\rfloor + 1',
        desc: 'Exact output map size given padding p, kernel size k, and stride s.',
      },
    ],
    steps: [
      { title: 'Place 3×3 kernel window', desc: 'Align filter over top-left patch of the pixel input grid.' },
      { title: 'Dot product & sum', desc: 'Multiply all 9 overlapping pairs and sum into one output pixel.' },
      { title: 'Slide across entire image', desc: 'Repeat row-by-row to build the complete Feature Map.' },
      { title: 'ReLU + Max Pool', desc: 'Zero out negative matches, then keep strongest activation in each 2×2 tile.' },
    ],
    code: `import numpy as np

def conv2d(image, kernel, stride=1):
    H, W = image.shape
    k = kernel.shape[0]
    out_h = (H - k) // stride + 1
    out_w = (W - k) // stride + 1
    out = np.zeros((out_h, out_w))
    for i in range(out_h):
        for j in range(out_w):
            patch = image[i*stride:i*stride+k, j*stride:j*stride+k]
            out[i, j] = np.sum(patch * kernel)
    return out

def max_pool2x2(fmap):
    H, W = fmap.shape
    return fmap[:H//2*2, :W//2*2].reshape(H//2, 2, W//2, 2).max(axis=(1, 3))`,
    pros: [
      'Massive weight sharing: a 3×3 filter uses just 9 parameters across any image size.',
      'Built-in translation equivariance (detects objects anywhere in the frame).',
      'Hierarchical feature extraction from pixels → edges → parts → objects.',
    ],
    cons: [
      'Limited receptive field in early layers compared to global self-attention.',
      'Not naturally rotation/scale invariant without augmentation.',
      'Fixed grid structure struggles on irregular graphs or raw sequences.',
    ],
    useCases: ['Medical X-ray & MRI diagnostics', 'Autonomous lane & object detection', 'Face recognition', 'Audio spectrogram classification'],
    takeaway: 'Draw a diagonal slash on the 10×10 grid and flip between Sobel X, Sobel Y, and Edge Detect — watching the exact 9 multiplications sum up makes convolution click permanently!',
  },

  'rnn-lstm': {
    intuition: [
      'Standard networks suffer total amnesia: they process each input independently. Recurrent Neural Networks (RNNs) add a feedback loop — passing a hidden memory vector hₜ from step t to step t+1 so words or time-series readings accumulate context.',
      'The fatal flaw of Vanilla RNNs is the Vanishing Gradient Problem: multiplying gradients through 20+ time steps shrinks early memories toward zero (just like playing telephone!).',
      'LSTMs fix this with a dedicated Cell State highway cₜ guarded by three learned gates: Forget Gate (what old info to erase), Input Gate (what new info to write), and Output Gate (what to expose as hₜ).',
    ],
    equations: [
      {
        label: 'Vanilla RNN Recurrence',
        tex: '\\mathbf{h}_t = \\tanh(W_{hh}\\mathbf{h}_{t-1} + W_{xh}\\mathbf{x}_t + \\mathbf{b})',
        desc: 'Repeated matrix multiplication causes gradients to vanish or explode over long sequences.',
      },
      {
        label: 'LSTM Gates (Sigmoid 0 → 1 Valves)',
        tex: '\\mathbf{f}_t = \\sigma(W_f[\\mathbf{h}_{t-1},\\mathbf{x}_t]), \\quad \\mathbf{i}_t = \\sigma(W_i[\\mathbf{h}_{t-1},\\mathbf{x}_t]), \\quad \\mathbf{o}_t = \\sigma(W_o[\\mathbf{h}_{t-1},\\mathbf{x}_t])',
        desc: 'Soft binary valves smoothly control remembering, writing, and reading.',
      },
      {
        label: 'Cell State Additive Highway',
        tex: '\\mathbf{c}_t = \\mathbf{f}_t \\odot \\mathbf{c}_{t-1} + \\mathbf{i}_t \\odot \\tilde{\\mathbf{c}}_t, \\qquad \\mathbf{h}_t = \\mathbf{o}_t \\odot \\tanh(\\mathbf{c}_t)',
        desc: 'Addition (not matrix multiply!) lets gradients flow uninterrupted across dozens of tokens.',
      },
    ],
    steps: [
      { title: 'Forget gate fₜ', desc: 'Inspect new token & previous state to decide which stale memories to decay.' },
      { title: 'Input gate iₜ + candidate c̃ₜ', desc: 'Generate new facts and scale how strongly to write them into memory.' },
      { title: 'Update cell highway cₜ', desc: 'Blend retained old memory with newly gated information additively.' },
      { title: 'Output gate oₜ', desc: 'Expose the relevant slice of long-term cell state as hidden state hₜ.' },
    ],
    code: `import numpy as np

def sigmoid(x): return 1.0 / (1.0 + np.exp(-x))

def lstm_step(x_t, h_prev, c_prev, W_f, W_i, W_c, W_o):
    concat = np.concatenate([h_prev, x_t])
    f_t = sigmoid(W_f @ concat)            # Forget valve
    i_t = sigmoid(W_i @ concat)            # Input valve
    c_tilde = np.tanh(W_c @ concat)        # Candidate info
    c_t = f_t * c_prev + i_t * c_tilde     # Additive highway!
    o_t = sigmoid(W_o @ concat)            # Output valve
    h_t = o_t * np.tanh(c_t)
    return h_t, c_t, (f_t, i_t, o_t)`,
    pros: [
      'Constant-size memory state works on arbitrarily long streaming sequences.',
      'LSTM cell-state highway preserves long-range dependencies far better than RNNs.',
      'O(T) linear compute per sequence (cheaper than O(T²) full attention).',
    ],
    cons: [
      'Strictly sequential: cannot process token 50 until token 49 finishes (slow on GPUs!).',
      'Fixed-size hidden state still bottlenecks huge documents.',
      'Largely replaced by Transformers for large-scale language modeling.',
    ],
    useCases: ['Real-time sensor & speech streaming', 'Financial time-series', 'Embedded edge wake-word models', 'State-space hybrid ancestors'],
    takeaway: 'Compare the gradient-survival bars in our lab: Vanilla RNN forgets step 1 exponentially, while LSTM’s additive cell highway carries memory straight through to the final word!',
  },

  transformer: {
    intuition: [
      'Transformers threw away recurrence completely and asked a revolutionary question: "Why whisper context down a 100-token chain when every word can look directly at EVERY other word simultaneously?"',
      'Self-Attention turns every token into three vectors: Query (what am I looking for?), Key (what label do I advertise?), and Value (what content do I carry?). Comparing Q·Kᵀ produces an instant relevance score between every pair of tokens.',
      'Dividing by √dₖ keeps dot products out of the saturated flat tails of Softmax. Running multiple Heads in parallel lets one head track grammar, another track pronouns ("it" → "animal"), and another track semantic tone!',
    ],
    equations: [
      {
        label: 'Scaled Dot-Product Attention',
        tex: '\\text{Attention}(Q, K, V) = \\text{softmax}\\!\\left(\\frac{QK^\\top}{\\sqrt{d_k}}\\right) V',
        desc: 'The single most influential equation in modern AI (Vaswani et al., 2017).',
      },
      {
        label: 'Multi-Head Attention',
        tex: '\\text{MHA}(X) = \\text{Concat}(\\text{head}_1, \\dots, \\text{head}_h) W^O',
        desc: 'Parallel attention subspaces let tokens attend to syntax, coreference, and meaning at once.',
      },
    ],
    steps: [
      { title: 'Project Q, K, V', desc: 'Multiply token embeddings by learned matrices W_Q, W_K, W_V.' },
      { title: 'Score compatibility', desc: 'Compute dot product Q·Kᵀ between the active token and every other token.' },
      { title: 'Scale & Softmax', desc: 'Divide by √dₖ and apply Softmax so attention weights sum strictly to 100%.' },
      { title: 'Mix Values V', desc: 'Output the weighted average of every token’s Value vector.' },
    ],
    code: `import numpy as np

def softmax(x, axis=-1):
    x = x - np.max(x, axis=axis, keepdims=True)
    e = np.exp(x)
    return e / np.sum(e, axis=axis, keepdims=True)

def self_attention(X, Wq, Wk, Wv):
    Q = X @ Wq
    K = X @ Wk
    V = X @ Wv
    d_k = Q.shape[-1]
    scores = (Q @ K.T) / np.sqrt(d_k)   # Prevent vanishing softmax grads
    weights = softmax(scores, axis=-1)   # Each row sums to 1.0
    out = weights @ V                    # Context-mixed token vectors
    return out, weights`,
    pros: [
      '100% parallel across all sequence tokens — unlocks massive GPU scaling.',
      'Direct O(1) path length between any two words, no matter how far apart.',
      'Multi-head specialization powers GPT, Gemini, Claude, ViT, and AlphaFold.',
    ],
    cons: [
      'Attention matrix scales quadratically O(T²) in memory and compute with context length.',
      'No built-in sense of word order — requires Positional Encodings (RoPE, sinusoidal).',
      'Very data- and compute-hungry to train from scratch.',
    ],
    useCases: ['Large Language Models (LLMs)', 'Vision Transformers (ViT)', 'Speech recognition (Whisper)', 'Protein folding (AlphaFold)'],
    takeaway: 'Click the word "it" in the sentence explorer and switch Attention Heads — watching pronoun coreference light up cleanly from "it" straight to "animal" explains modern AI in one second!',
  },

  autoencoder: {
    intuition: [
      'Imagine forcing an artist to describe a complex shape using only TWO numbers scribbled on a sticky note, then handing that note to a second artist who must redraw the original shape perfectly.',
      'That deliberate pinch in the middle is the Information Bottleneck (Latent Space z). To minimize reconstruction error, the Encoder cannot cheat by copying pixels — it is forced to discover the true underlying factors of variation (like scale, aspect ratio, rotation, or curve)!',
      'Once trained, you can throw away the encoder, pick ANY coordinate inside the 2D latent map, and let the Decoder hallucinate smooth brand-new interpolations.',
    ],
    equations: [
      {
        label: 'Encoder → Bottleneck → Decoder',
        tex: '\\mathbf{z} = f_{\\text{enc}}(\\mathbf{x}), \\qquad \\hat{\\mathbf{x}} = g_{\\text{dec}}(\\mathbf{z})',
        desc: 'Maps high-dimensional input x down to tiny code z, then reconstructs x̂.',
      },
      {
        label: 'Reconstruction Loss (MSE)',
        tex: '\\mathcal{L}_{\\text{AE}} = \\frac{1}{n}\\sum_{i=1}^n \\|\\mathbf{x}_i - g_{\\text{dec}}(f_{\\text{enc}}(\\mathbf{x}_i))\\|^2',
        desc: 'Self-supervised! The input itself acts as the ground-truth label.',
      },
    ],
    steps: [
      { title: 'Encode input x', desc: 'Compress raw features down into low-dim latent coordinates z.' },
      { title: 'Pass through bottleneck', desc: 'Low dimension forces retention of only meaningful structure.' },
      { title: 'Decode back to x̂', desc: 'Expand z back up to original output dimensions.' },
      { title: 'Minimize reconstruction gap', desc: 'Train end-to-end until x̂ closely matches x.' },
    ],
    code: `import torch.nn as nn

class Autoencoder(nn.Module):
    def __init__(self, in_dim=784, latent_dim=2):
        super().__init__()
        self.encoder = nn.Sequential(
            nn.Linear(in_dim, 128), nn.ReLU(),
            nn.Linear(128, latent_dim),
        )
        self.decoder = nn.Sequential(
            nn.Linear(latent_dim, 128), nn.ReLU(),
            nn.Linear(128, in_dim), nn.Sigmoid(),
        )

    def forward(self, x):
        z = self.encoder(x)
        x_hat = self.decoder(z)
        return x_hat, z`,
    pros: [
      'Purely self-supervised — needs zero human-annotated labels.',
      'Learns rich non-linear compressions that outperform linear PCA.',
      'High reconstruction error instantly flags anomalies (fraud, defective parts).',
    ],
    cons: [
      'Standard autoencoders can leave dead gaps in latent space (VAEs solve this).',
      'MSE loss often produces slightly blurry image reconstructions.',
      'Too wide a bottleneck lets the network learn a trivial identity copy.',
    ],
    useCases: ['Industrial anomaly detection', 'Image denoising & super-resolution', 'Latent diffusion compression (SDXL)', 'Drug molecule generation'],
    takeaway: 'PCA is literally a single-layer linear Autoencoder! Drag the dot smoothly across our 2D latent space to see how real neural manifolds turn raw coordinates into continuous shapes.',
  },

  gan: {
    intuition: [
      'Instead of defining a strict pixel-by-pixel reconstruction loss, Generative Adversarial Networks (GANs) stage an eternal cat-and-mouse game between two neural networks: a Forger (Generator G) and an Art Detective (Discriminator D).',
      'G starts from pure random Gaussian noise z and tries to paint fakes matching the real data distribution. D receives both real and fake samples and tries to score P(Real).',
      'As D gets sharper at catching fakes, its gradient tells G exactly HOW to improve. At theoretical Nash equilibrium, G’s distribution matches the real data identically and D can only guess 50/50 (a flat 0.5 curve)!',
    ],
    equations: [
      {
        label: 'Minimax Adversarial Objective',
        tex: '\\min_G \\max_D \\; V(D, G) = \\mathbb{E}_{\\mathbf{x}\\sim p_{\\text{data}}}[\\log D(\\mathbf{x})] + \\mathbb{E}_{\\mathbf{z}\\sim p_z}[\\log(1 - D(G(\\mathbf{z})))]',
        desc: 'D maximizes classification accuracy; G minimizes D’s ability to spot fakes.',
      },
      {
        label: 'Optimal Discriminator',
        tex: 'D^*(x) = \\frac{p_{\\text{data}}(x)}{p_{\\text{data}}(x) + p_g(x)} \\xrightarrow{p_g = p_{\\text{data}}} \\frac{1}{2}',
        desc: 'When fake matches real everywhere, the optimal detective outputs 0.5 flat!',
      },
    ],
    steps: [
      { title: 'Sample real & noise', desc: 'Draw real batch x ~ p_data and random Gaussian noise z ~ N(0, I).' },
      { title: 'Train Discriminator D', desc: 'Push D(x) → 1 for real samples and D(G(z)) → 0 for fakes.' },
      { title: 'Train Generator G', desc: 'Freeze D and nudge G so D(G(z)) climbs toward 1 (fooling D).' },
      { title: 'Seek Nash equilibrium', desc: 'Watch p_fake align over p_real while D(x) flattens near 0.5.' },
    ],
    code: `# Core PyTorch GAN training step
for real_x in dataloader:
    # 1. Update Discriminator: max log D(x) + log(1 - D(G(z)))
    z = torch.randn(batch_size, latent_dim)
    fake_x = G(z).detach()
    d_loss = bce(D(real_x), ones) + bce(D(fake_x), zeros)
    opt_D.zero_grad(); d_loss.backward(); opt_D.step()

    # 2. Update Generator: max log D(G(z))  (non-saturating)
    z = torch.randn(batch_size, latent_dim)
    g_loss = bce(D(G(z)), ones)
    opt_G.zero_grad(); g_loss.backward(); opt_G.step()`,
    pros: [
      'Produces razor-sharp realistic samples without blurry MSE averaging.',
      'Fast single-pass generation (unlike multi-step diffusion sampling).',
      'Inspired adversarial losses across style transfer, super-res, and audio.',
    ],
    cons: [
      'Notoriously tricky to train — prone to oscillation and vanishing gradients.',
      'Mode Collapse: Generator gets lazy and repeatedly outputs only one convincing peak!',
      'Largely superseded by Diffusion Models for diverse general-purpose image synthesis.',
    ],
    useCases: ['Image super-resolution (ESRGAN)', 'Image-to-image translation (CycleGAN)', 'Deepfakes & neural rendering', 'Data augmentation'],
    takeaway: 'Toggle "Mode Collapse" mode in our lab — watching the Generator shove its entire mass onto just one peak of a bimodal curve shows you the single most famous failure mode in Generative AI!',
  },
};
