export const ML_CONTENT = {
  'linear-regression': {
    intuition: [
      'Linear Regression asks the simplest possible question in Machine Learning: "What straight line (or flat hyperplane) sits as close as possible to all my data points?"',
      'Instead of memorizing every point, it compresses the entire trend into just two numbers per dimension: a slope (weight w) that controls tilt, and an intercept (bias b) that shifts the line vertically. The vertical gap between each real dot and the line is called a residual.',
      'By squaring those residuals (Mean Squared Error), large mistakes are punished far more heavily than tiny ones — and the loss surface forms a smooth convex bowl with one unique global minimum.',
    ],
    equations: [
      {
        label: 'Hypothesis (Prediction)',
        tex: '\\hat{y} = w x + b \\quad \\text{(or } \\hat{\\mathbf{y}} = X\\mathbf{w} + b\\text{)}',
        desc: 'Linear combination of input features weighted by learned parameters w plus bias b.',
      },
      {
        label: 'Mean Squared Error (MSE) Loss',
        tex: '\\mathcal{L}(w, b) = \\frac{1}{n} \\sum_{i=1}^{n} \\left(\\hat{y}_i - y_i\\right)^2',
        desc: 'Convex quadratic objective measuring the average squared vertical distance (residual boxes).',
      },
      {
        label: 'Gradient Descent Update',
        tex: 'w \\leftarrow w - \\alpha \\frac{2}{n}\\sum_{i=1}^n (\\hat{y}_i - y_i)x_i, \\qquad b \\leftarrow b - \\alpha \\frac{2}{n}\\sum_{i=1}^n (\\hat{y}_i - y_i)',
        desc: 'Steps opposite the slope of the loss bowl using learning rate α.',
      },
      {
        label: 'Exact Closed-Form (OLS Normal Equation)',
        tex: '\\mathbf{w}^* = (X^\\top X)^{-1} X^\\top \\mathbf{y}',
        desc: 'Jumps directly to the minimum in one matrix solve when features are well-conditioned and small.',
      },
    ],
    steps: [
      { title: 'Initialize parameters', desc: 'Start with w = 0, b = 0 (or small random values).' },
      { title: 'Forward prediction', desc: 'Compute ŷ = w·x + b for every data point.' },
      { title: 'Measure residuals & MSE', desc: 'Square each error (ŷᵢ − yᵢ) and average them.' },
      { title: 'Compute gradients', desc: 'Find ∂L/∂w and ∂L/∂b to learn which direction reduces loss fastest.' },
      { title: 'Update & repeat', desc: 'Nudge w and b opposite the gradient until the line stabilizes.' },
    ],
    code: `import numpy as np

class LinearRegressionGD:
    def __init__(self, lr=0.05, epochs=300):
        self.lr = lr
        self.epochs = epochs
        self.w = 0.0
        self.b = 0.0

    def fit(self, X, y):
        n = len(y)
        for _ in range(self.epochs):
            y_pred = self.w * X + self.b
            error = y_pred - y
            # Gradients of Mean Squared Error
            dw = (2 / n) * np.dot(error, X)
            db = (2 / n) * np.sum(error)
            self.w -= self.lr * dw
            self.b -= self.lr * db
        return self

    def predict(self, X):
        return self.w * X + self.b

# Closed-form OLS check
def ols_fit(X, y):
    Xb = np.c_[np.ones(len(X)), X]
    b, w = np.linalg.inv(Xb.T @ Xb) @ (Xb.T @ y)
    return w, b`,
    pros: [
      'Blazingly fast, closed-form solution available, easy to interpret weights.',
      'Convex loss guarantees convergence to the exact global optimum.',
      'Excellent baseline before moving to non-linear or tree-based models.',
    ],
    cons: [
      'Assumes a strictly linear relationship between inputs and target.',
      'Very sensitive to extreme outliers because residuals are squared.',
      'Multicollinearity destabilizes weight estimates without Ridge/Lasso regularization.',
    ],
    useCases: ['House price prediction', 'Demand & revenue forecasting', 'Ad spend ROI attribution', 'Sensor calibration'],
    takeaway: 'Never jump straight to a neural network! Always fit Linear Regression first — its R² score and residual plot immediately tell you whether the underlying problem even needs non-linearity.',
  },

  'logistic-regression': {
    intuition: [
      'Despite its name, Logistic Regression is a classification algorithm — not regression! If you try to predict a 0-or-1 label with a straight line, predictions shoot off to −50 or +200, which makes no sense as a probability.',
      'Logistic Regression fixes this in one elegant move: compute the linear score z = w·x + b, then pass it through the S-shaped Sigmoid function σ(z), squashing every real number cleanly into (0, 1).',
      'Where σ(z) = 0.5 (meaning z = 0), you get a crisp straight line separating Class 0 from Class 1 — the decision boundary.',
    ],
    equations: [
      {
        label: 'Sigmoid Probability Function',
        tex: 'p = \\sigma(z) = \\frac{1}{1 + e^{-z}}, \\qquad z = \\mathbf{w}^\\top \\mathbf{x} + b',
        desc: 'Maps unbounded log-odds z smoothly into a valid probability between 0 and 1.',
      },
      {
        label: 'Binary Cross-Entropy (Log Loss)',
        tex: '\\mathcal{L}(\\mathbf{w}, b) = -\\frac{1}{n}\\sum_{i=1}^n \\Big[y_i \\log(p_i) + (1-y_i)\\log(1-p_i)\\Big]',
        desc: 'Convex penalty that grows toward infinity when the model is confidently wrong.',
      },
      {
        label: 'Clean Gradient Identity',
        tex: '\\frac{\\partial \\mathcal{L}}{\\partial \\mathbf{w}} = \\frac{1}{n} X^\\top (\\mathbf{p} - \\mathbf{y})',
        desc: 'Notice it looks identical to Linear Regression — the sigmoid derivative cancels cleanly!',
      },
    ],
    steps: [
      { title: 'Compute linear score z', desc: 'Dot product features with weights w and add bias b.' },
      { title: 'Apply Sigmoid', desc: 'Convert z into predicted probability p ∈ (0, 1).' },
      { title: 'Evaluate Log Loss', desc: 'Penalize confident misclassifications heavily.' },
      { title: 'Gradient Descent step', desc: 'Update w and b using the crisp (p − y)·x gradient.' },
      { title: 'Threshold decision', desc: 'Classify as 1 if p ≥ threshold (default 0.5), else 0.' },
    ],
    code: `import numpy as np

def sigmoid(z):
    return 1.0 / (1.0 + np.exp(-np.clip(z, -30, 30)))

class LogisticRegressionScratch:
    def __init__(self, lr=0.1, epochs=400):
        self.lr = lr
        self.epochs = epochs

    def fit(self, X, y):
        n, d = X.shape
        self.w = np.zeros(d)
        self.b = 0.0
        for _ in range(self.epochs):
            z = X @ self.w + self.b
            p = sigmoid(z)
            diff = p - y
            self.w -= self.lr * (X.T @ diff) / n
            self.b -= self.lr * np.mean(diff)
        return self

    def predict_proba(self, X):
        return sigmoid(X @ self.w + self.b)`,
    pros: [
      'Outputs well-calibrated probabilities, not just hard class labels.',
      'Convex loss surface with fast, stable training even on huge sparse data.',
      'Weights directly represent log-odds impact of each feature.',
    ],
    cons: [
      'Only produces linear decision boundaries unless features are engineered.',
      'Underfits non-linear shapes like circles, XOR, or spirals.',
      'Requires feature scaling when using L1/L2 regularization.',
    ],
    useCases: ['Credit default risk scoring', 'Email spam detection', 'Medical disease probability', 'Click-through rate (CTR) prediction'],
    takeaway: 'Logistic Regression is literally a single neuron with a Sigmoid activation and Log Loss — master this deeply and you already understand the final layer of every binary deep learning classifier!',
  },

  knn: {
    intuition: [
      'K-Nearest Neighbors (KNN) follows the oldest proverb in life: "You are the average of the five people closest to you." It does zero training math upfront — it simply stores the entire dataset in memory.',
      'When a brand-new query point arrives, KNN measures the distance from the query to every stored example, finds the K nearest ones, and takes a vote (majority class for classification, mean for regression).',
      'K directly controls the bias–variance tradeoff: K = 1 creates jagged, overfitted islands around single noisy dots; large K smooths out the boundary until minority pockets vanish.',
    ],
    equations: [
      {
        label: 'Euclidean Distance (L2)',
        tex: 'd_2(\\mathbf{p}, \\mathbf{q}) = \\sqrt{\\sum_{j=1}^d (p_j - q_j)^2}',
        desc: 'Straight-line geometric distance — best for continuous isotropic features.',
      },
      {
        label: 'Manhattan Distance (L1)',
        tex: 'd_1(\\mathbf{p}, \\mathbf{q}) = \\sum_{j=1}^d |p_j - q_j|',
        desc: 'Grid-walk distance — less sensitive to single large coordinate outliers.',
      },
      {
        label: 'Distance-Weighted Voting',
        tex: '\\hat{y} = \\arg\\max_c \\sum_{i \\in \\mathcal{N}_K(\\mathbf{q})} \\frac{\\mathbb{1}[y_i = c]}{d(\\mathbf{q}, \\mathbf{x}_i) + \\epsilon}',
        desc: 'Closer neighbors earn louder votes, preventing far-away ties from overriding local evidence.',
      },
    ],
    steps: [
      { title: 'Store training data', desc: 'No model weights are learned — KNN is a lazy learner.' },
      { title: 'Compute distances', desc: 'Measure L2 or L1 distance from query q to every stored point.' },
      { title: 'Select K smallest', desc: 'Expand an invisible circle/diamond until exactly K points fall inside.' },
      { title: 'Vote (uniform or weighted)', desc: 'Count class votes among the K neighbors and output the winner.' },
    ],
    code: `import numpy as np
from collections import Counter

class KNNClassifier:
    def __init__(self, k=5, metric="euclidean"):
        self.k = k
        self.metric = metric

    def fit(self, X, y):
        self.X = np.asarray(X)
        self.y = np.asarray(y)

    def _dist(self, q):
        if self.metric == "manhattan":
            return np.sum(np.abs(self.X - q), axis=1)
        return np.sqrt(np.sum((self.X - q) ** 2, axis=1))

    def predict_one(self, q):
        dists = self._dist(q)
        idx = np.argsort(dists)[:self.k]
        votes = Counter(self.y[idx])
        return votes.most_common(1)[0][0]`,
    pros: [
      'Zero training time and naturally handles complex multi-class boundaries.',
      'No assumptions about data distribution or linear separability.',
      'Extremely intuitive to explain visually to non-technical stakeholders.',
    ],
    cons: [
      'Slow prediction O(n·d) on massive datasets without KD-Trees or HNSW.',
      'Breaks down under the Curse of Dimensionality (all points feel equidistant).',
      'Mandatory feature scaling — a feature in meters vs millimeters ruins distances.',
    ],
    useCases: ['Item similarity & recommendations', 'Anomaly detection', 'Handwriting prototypes', 'Semantic vector search (ANN)'],
    takeaway: 'Modern RAG and vector databases (FAISS, Pinecone, Qdrant) are basically KNN supercharged with embeddings and approximate neighbor graphs!',
  },

  'decision-tree': {
    intuition: [
      'A Decision Tree plays a smart game of "20 Questions" with your data. At each node it tests every feature and threshold to find the single axis-aligned cut that makes the resulting child groups as pure as possible.',
      'Purity is quantified by Gini Impurity or Shannon Entropy. A box containing 50% red and 50% blue points has maximum chaos (Gini = 0.5, Entropy = 1.0). A box with 100% blue points has impurity 0.',
      'Notice the visual signature of trees: every boundary is a horizontal or vertical stair-step! Without limiting max_depth, the tree keeps slicing until it memorizes every noisy dot.',
    ],
    equations: [
      {
        label: 'Gini Impurity',
        tex: 'G(S) = 1 - \\sum_{c=1}^C p_c^2',
        desc: 'Probability of misclassifying a randomly chosen sample from node S.',
      },
      {
        label: 'Shannon Entropy',
        tex: 'H(S) = -\\sum_{c=1}^C p_c \\log_2(p_c)',
        desc: 'Information-theoretic measure of uncertainty in bits.',
      },
      {
        label: 'Information Gain (Split Score)',
        tex: 'IG(S, t) = I(S) - \\left(\\frac{|S_L|}{|S|} I(S_L) + \\frac{|S_R|}{|S|} I(S_R)\\right)',
        desc: 'Greedy CART criterion chooses feature & threshold t maximizing weighted impurity drop.',
      },
    ],
    steps: [
      { title: 'Compute root impurity', desc: 'Measure Gini or Entropy of all samples entering the node.' },
      { title: 'Scan candidate splits', desc: 'Test midpoints between sorted values of each feature x and y.' },
      { title: 'Pick best Information Gain', desc: 'Split node into Left (≤ t) and Right (> t) children.' },
      { title: 'Recurse until stopping rule', desc: 'Stop at pure leaf, max_depth, or min_samples_split.' },
    ],
    code: `import numpy as np

def gini(y):
    if len(y) == 0:
        return 0.0
    _, counts = np.unique(y, return_counts=True)
    p = counts / len(y)
    return 1.0 - np.sum(p ** 2)

def best_split(X, y):
    best_gain, best_feat, best_thr = -1, None, None
    parent_imp = gini(y)
    n, d = X.shape
    for f in range(d):
        vals = np.unique(X[:, f])
        for i in range(len(vals) - 1):
            thr = 0.5 * (vals[i] + vals[i + 1])
            left = y[X[:, f] <= thr]
            right = y[X[:, f] > thr]
            gain = parent_imp - (len(left)*gini(left) + len(right)*gini(right)) / n
            if gain > best_gain:
                best_gain, best_feat, best_thr = gain, f, thr
    return best_feat, best_thr, best_gain`,
    pros: [
      'Crystal-clear white-box rules — humans can trace every single decision.',
      'Needs zero feature scaling and naturally handles mixed numeric/categorical data.',
      'Captures sharp non-linear feature interactions automatically.',
    ],
    cons: [
      'High variance: changing a few training points can completely change the tree.',
      'Overfits badly when grown deep without pruning or depth limits.',
      'Struggles to approximate smooth diagonal boundaries cleanly.',
    ],
    useCases: ['Loan approval rules', 'Medical triage flowcharts', 'Fraud screening logic', 'Base learner for ensembles'],
    takeaway: 'A single Decision Tree is rarely deployed alone for top accuracy — its real superpower is becoming the building block of Random Forests and Gradient Boosted Trees!',
  },

  'random-forest': {
    intuition: [
      'A single deep Decision Tree is brilliant but moody — give it slightly different data and it draws a wildly different boundary. Random Forest solves this with "wisdom of the crowd."',
      'It builds dozens or hundreds of diverse trees using two injections of randomness: (1) Bootstrap sampling (each tree sees a random draw with replacement), and (2) Random feature subsets at every split.',
      'When predicting, every tree casts a vote. Individual overfitting errors cancel out, dramatically cutting variance while keeping the low bias of deep trees.',
    ],
    equations: [
      {
        label: 'Ensemble Probability Averaging',
        tex: '\\hat{p}(y=c \\mid \\mathbf{x}) = \\frac{1}{B} \\sum_{b=1}^{B} p_b(y=c \\mid \\mathbf{x})',
        desc: 'Soft-voting across B decorrelated bootstrapped trees yields smooth confidence maps.',
      },
      {
        label: 'Variance Reduction Identity',
        tex: '\\text{Var}(\\bar{T}) = \\rho\\sigma^2 + \\frac{1-\\rho}{B}\\sigma^2',
        desc: 'Lowering tree correlation ρ via feature subsampling shrinks variance beyond just increasing B.',
      },
    ],
    steps: [
      { title: 'Bootstrap resample', desc: 'Draw n samples with replacement for each tree b = 1..B (~63.2% unique).' },
      { title: 'Subsample features', desc: 'At each split consider only m ≈ √d random features to decorrelate trees.' },
      { title: 'Grow deep trees', desc: 'Train each tree with minimal pruning (low bias, high variance).' },
      { title: 'Aggregate predictions', desc: 'Majority vote (classification) or mean (regression) averages out noise.' },
    ],
    code: `import numpy as np
from sklearn.tree import DecisionTreeClassifier

class SimpleRandomForest:
    def __init__(self, n_trees=25, max_depth=6):
        self.n_trees = n_trees
        self.max_depth = max_depth
        self.trees = []

    def fit(self, X, y):
        n = len(X)
        self.trees = []
        for _ in range(self.n_trees):
            # Bootstrap sample with replacement
            idx = np.random.choice(n, size=n, replace=True)
            tree = DecisionTreeClassifier(
                max_depth=self.max_depth,
                max_features="sqrt",
            )
            tree.fit(X[idx], y[idx])
            self.trees.append(tree)
        return self

    def predict_proba(self, X):
        probs = np.array([t.predict_proba(X) for t in self.trees])
        return probs.mean(axis=0)`,
    pros: [
      'Rock-solid accuracy out of the box with very little hyperparameter tuning.',
      'Virtually immune to overfitting as you add more trees.',
      'Gives built-in feature importance and free Out-of-Bag (OOB) validation error.',
    ],
    cons: [
      'Loses single-tree interpretability; harder to visualize 500 trees at once.',
      'Larger memory footprint and slower inference than linear models.',
      'Cannot extrapolate beyond the target range seen during training.',
    ],
    useCases: ['Tabular business analytics', 'Churn prediction', 'Sensor fault diagnosis', 'Bioinformatics classification'],
    takeaway: 'In our visual lab, toggle between inspecting one single tree and the full Random Forest — watch how jagged boxes instantly melt into a confident, balanced heatmap!',
  },

  svm: {
    intuition: [
      'Many lines can separate two clean blobs — Logistic Regression picks one that gives good probabilities, while Support Vector Machine (SVM) asks: "Which line leaves the widest possible empty street between the two classes?"',
      'Only the closest points sitting right on the curbs of that street — the Support Vectors — define the entire boundary. Delete every other point far behind the curb and the line does not budge a single pixel!',
      'When data is twisted in circles or XOR patterns, the Kernel Trick implicitly maps points into a higher-dimensional space where a flat hyperplane cleanly slices them apart.',
    ],
    equations: [
      {
        label: 'Soft-Margin Primal Objective',
        tex: '\\min_{\\mathbf{w}, b} \\; \\frac{1}{2}\\|\\mathbf{w}\\|^2 + C \\sum_{i=1}^n \\max\\big(0,\\, 1 - y_i(\\mathbf{w}^\\top\\mathbf{x}_i + b)\\big)',
        desc: 'Balances maximizing margin width (2/‖w‖) against penalizing margin violations by C.',
      },
      {
        label: 'Radial Basis Function (RBF) Kernel',
        tex: 'K(\\mathbf{x}_i, \\mathbf{x}_j) = \\exp\\!\\left(-\\gamma \\|\\mathbf{x}_i - \\mathbf{x}_j\\|^2\\right)',
        desc: 'Measures smooth similarity as if points lived in an infinite-dimensional Hilbert space.',
      },
      {
        label: 'Dual Prediction Function',
        tex: 'f(\\mathbf{x}) = \\sum_{i \\in \\text{SV}} \\alpha_i y_i K(\\mathbf{x}_i, \\mathbf{x}) + b',
        desc: 'Only support vectors have nonzero Lagrange multiplier αᵢ > 0.',
      },
    ],
    steps: [
      { title: 'Choose kernel & C', desc: 'Select Linear, Poly, or RBF similarity and slack penalty C.' },
      { title: 'Maximize margin street', desc: 'Minimize ‖w‖² + C · hinge loss (or dual quadratic program).' },
      { title: 'Identify support vectors', desc: 'Points with yᵢ·f(xᵢ) ≤ 1 lie on or inside the margin.' },
      { title: 'Classify new points', desc: 'Evaluate sign of weighted kernel sum over support vectors.' },
    ],
    code: `import numpy as np

def rbf_kernel(A, B, gamma=0.5):
    sq_a = np.sum(A ** 2, axis=1, keepdims=True)
    sq_b = np.sum(B ** 2, axis=1)
    return np.exp(-gamma * (sq_a + sq_b - 2 * A @ B.T))

# Linear Soft-Margin SVM via Hinge Loss Subgradient
def train_linear_svm(X, y_pm1, C=1.0, lr=0.01, epochs=600):
    w = np.zeros(X.shape[1])
    b = 0.0
    for _ in range(epochs):
        margins = y_pm1 * (X @ w + b)
        viol = margins < 1.0
        dw = w - C * (X[viol].T @ y_pm1[viol]) / len(X)
        db = -C * np.sum(y_pm1[viol]) / len(X)
        w -= lr * dw
        b -= lr * db
    return w, b`,
    pros: [
      'Super effective in high-dimensional spaces (text, genomics, image descriptors).',
      'Maximizing the margin provides strong theoretical generalization bounds.',
      'Kernel trick handles complex non-linear rings and islands effortlessly.',
    ],
    cons: [
      'Kernel matrix scales as O(n²), making exact kernel SVM slow past ~50k rows.',
      'Sensitive to feature scaling and tuning of C and γ.',
      'Does not natively output calibrated probabilities without Platt scaling.',
    ],
    useCases: ['Text/document categorization', 'Face & edge classification', 'Protein structure prediction', 'Small-sample high-dim datasets'],
    takeaway: 'C controls your tolerance for rebels: huge C creates a narrow, strict street that overfits noise; small C widens the street for smoother generalization!',
  },

  'naive-bayes': {
    intuition: [
      'Instead of directly drawing a boundary line (discriminative), Gaussian Naive Bayes models what each class actually looks like (generative) by fitting a bell curve (mean μ and variance σ²) for every feature inside each class.',
      'To classify a new probe point, it applies Bayes Theorem: multiply each class prior P(y) by how likely the probe coordinates are under that class bell curve P(x|y), then normalize so probabilities sum to 1.',
      'The "Naive" assumption simply pretends features x₁ and x₂ are conditionally independent given the class — slightly wrong in real life, yet astonishingly effective in practice!',
    ],
    equations: [
      {
        label: 'Bayes Theorem Posterior',
        tex: 'P(y \\mid \\mathbf{x}) = \\frac{P(y)\\prod_{j=1}^d P(x_j \\mid y)}{\\sum_{c} P(c)\\prod_{j=1}^d P(x_j \\mid c)}',
        desc: 'Turns prior belief + feature likelihood into calibrated class probability.',
      },
      {
        label: 'Gaussian Class-Conditional Likelihood',
        tex: 'P(x_j \\mid y=c) = \\frac{1}{\\sqrt{2\\pi\\sigma_{cj}^2}} \\exp\\!\\left(-\\frac{(x_j - \\mu_{cj})^2}{2\\sigma_{cj}^2}\\right)',
        desc: 'Each class forms an axis-aligned elliptical contour defined solely by μ and σ².',
      },
    ],
    steps: [
      { title: 'Compute class priors', desc: 'Count fraction of training rows belonging to each class.' },
      { title: 'Fit μ and σ² per class', desc: 'Estimate mean and variance of each feature separately per class.' },
      { title: 'Compute log-likelihoods', desc: 'Use logs to prevent multiplying tiny probabilities to underflow.' },
      { title: 'Apply Softmax normalization', desc: 'Convert unnormalized log-posteriors into crisp probabilities.' },
    ],
    code: `import numpy as np

class GaussianNaiveBayes:
    def fit(self, X, y):
        self.classes = np.unique(y)
        self.stats = {}
        for c in self.classes:
            Xc = X[y == c]
            self.stats[c] = (
                len(Xc) / len(X),       # prior P(y=c)
                Xc.mean(axis=0),        # mean mu
                Xc.var(axis=0) + 1e-6,  # var sigma^2
            )
        return self

    def predict_proba(self, X):
        log_probs = []
        for c in self.classes:
            prior, mu, var = self.stats[c]
            ll = -0.5 * np.sum(np.log(2 * np.pi * var) + ((X - mu) ** 2) / var, axis=1)
            log_probs.append(np.log(prior) + ll)
        lp = np.vstack(log_probs).T
        lp -= lp.max(axis=1, keepdims=True)
        exp = np.exp(lp)
        return exp / exp.sum(axis=1, keepdims=True)`,
    pros: [
      'Trains in a single ultra-fast linear pass — handles streaming data naturally.',
      'Performs surprisingly well even with very small training sets.',
      'Provides exact, interpretable Bayes factor breakdowns per feature.',
    ],
    cons: [
      'Independence assumption produces diagonal/axis-aligned ellipses (ignores covariance).',
      'Probability estimates can be overconfident when features are strongly correlated.',
      'Gaussian assumption breaks down on heavily skewed or multimodal features.',
    ],
    useCases: ['Real-time spam filtering', 'Sentiment analysis baselines', 'News topic categorization', 'Medical diagnostic priors'],
    takeaway: 'Because Naive Bayes models P(x|y), it automatically forms smooth quadratic (curved) boundaries whenever two classes have different spreads — no kernel trick required!',
  },

  'gradient-boosting': {
    intuition: [
      'Random Forest builds trees independently in parallel to average out errors. Gradient Boosting builds trees sequentially like a relay team: Tree 1 makes a rough guess, Tree 2 specifically trains on the mistakes (residuals) Tree 1 missed, Tree 3 fixes what remains, and so on!',
      'Each weak tree is multiplied by a small shrinkage factor (learning rate η) before being added to the running prediction. Small careful steps let the ensemble hug intricate curves without exploding.',
      'The name "Gradient" Boosting comes from a gorgeous insight: for MSE loss, the negative gradient with respect to predictions is literally the residual (y − ŷ)!',
    ],
    equations: [
      {
        label: 'Additive Stage-Wise Model',
        tex: 'F_M(x) = F_0(x) + \\sum_{m=1}^{M} \\eta \\cdot h_m(x)',
        desc: 'Final prediction is a baseline constant F₀ plus M scaled weak learners hₘ.',
      },
      {
        label: 'Pseudo-Residuals (Negative Gradient)',
        tex: 'r_{im} = -\\left[\\frac{\\partial \\mathcal{L}(y_i, F(x_i))}{\\partial F(x_i)}\\right]_{F=F_{m-1}} \\xrightarrow{\\text{MSE}} y_i - F_{m-1}(x_i)',
        desc: 'Each new tree fits the exact slope of the loss where current predictions err most.',
      },
    ],
    steps: [
      { title: 'Start with constant F₀', desc: 'Initialize every prediction to the mean target value ȳ.' },
      { title: 'Compute residuals', desc: 'Measure leftover errors rᵢ = yᵢ − F(xᵢ) at every point.' },
      { title: 'Fit a weak stump/tree', desc: 'Train a shallow tree hₘ(x) to predict those residuals.' },
      { title: 'Update with learning rate', desc: 'Set F ← F + η · hₘ(x) and watch the residual plot flatten toward zero!' },
    ],
    code: `import numpy as np
from sklearn.tree import DecisionTreeRegressor

class SimpleGradientBoosting:
    def __init__(self, n_estimators=20, lr=0.2, max_depth=2):
        self.n_estimators = n_estimators
        self.lr = lr
        self.max_depth = max_depth
        self.trees = []

    def fit(self, X, y):
        self.f0 = np.mean(y)
        pred = np.full_like(y, self.f0, dtype=float)
        self.trees = []
        for _ in range(self.n_estimators):
            residuals = y - pred
            stump = DecisionTreeRegressor(max_depth=self.max_depth)
            stump.fit(X, residuals)
            pred += self.lr * stump.predict(X)
            self.trees.append(stump)
        return self

    def predict(self, X):
        pred = np.full(len(X), self.f0, dtype=float)
        for stump in self.trees:
            pred += self.lr * stump.predict(X)
        return pred`,
    pros: [
      'Undisputed king of tabular / structured ML datasets (XGBoost, LightGBM, CatBoost).',
      'Flexibly optimizes any differentiable loss function (MSE, MAE, Log Loss, Huber).',
      'Low bias AND low variance when learning rate and tree depth are tuned together.',
    ],
    cons: [
      'Sequential training makes trees harder to parallelize than Random Forest.',
      'Can overfit noisy labels if you push too many boosting rounds.',
      'More sensitive to hyperparameter tuning (η, max_depth, subsample).',
    ],
    useCases: ['Kaggle tabular winners', 'Credit & fraud risk engines', 'Search ranking (LambdaMART)', 'Demand & energy forecasting'],
    takeaway: 'Keep an eye on the bottom Residual chart as you step through boosting rounds — learning really IS just recursively shrinking what you got wrong last round!',
  },

  kmeans: {
    intuition: [
      'K-Means is the quintessential Unsupervised Learning algorithm: no labels exist, yet you ask it to discover K natural groups by minimizing the total squared distance from every dot to its nearest cluster center (centroid).',
      'It solves this NP-hard problem using a delightfully simple two-step dance (Lloyd’s Algorithm): Step 1 assigns every point to its nearest centroid (forming Voronoi polygons). Step 2 moves every centroid to the average position of its assigned points.',
      'Every single iteration strictly decreases (or holds) the inertia (WCSS), guaranteeing quick convergence to a local optimum.',
    ],
    equations: [
      {
        label: 'Within-Cluster Sum of Squares (Inertia)',
        tex: 'J = \\sum_{k=1}^{K} \\sum_{\\mathbf{x}_i \\in C_k} \\|\\mathbf{x}_i - \\boldsymbol{\\mu}_k\\|^2',
        desc: 'Compactness score minimized by alternating assignment and centroid updates.',
      },
      {
        label: 'Centroid Update Rule',
        tex: '\\boldsymbol{\\mu}_k = \\frac{1}{|C_k|} \\sum_{\\mathbf{x}_i \\in C_k} \\mathbf{x}_i',
        desc: 'The arithmetic mean uniquely minimizes squared distance inside cluster Cₖ.',
      },
    ],
    steps: [
      { title: 'Initialize K centroids', desc: 'Pick K starting positions (random or smart K-Means++ spread).' },
      { title: 'Assignment step (E)', desc: 'Color every point according to whichever centroid is closest.' },
      { title: 'Update step (M)', desc: 'Slide each centroid to the center of mass of its colored points.' },
      { title: 'Repeat until stable', desc: 'Stop when centroids barely move and inertia plateaus.' },
    ],
    code: `import numpy as np

def kmeans(X, k=3, max_iters=100):
    rng = np.random.default_rng(42)
    centroids = X[rng.choice(len(X), size=k, replace=False)]
    for _ in range(max_iters):
        # Compute (n, k) distance matrix and assign clusters
        dists = np.linalg.norm(X[:, None, :] - centroids[None, :, :], axis=2)
        labels = np.argmin(dists, axis=1)
        new_centroids = np.array([
            X[labels == j].mean(axis=0) if np.any(labels == j) else centroids[j]
            for j in range(k)
        ])
        if np.allclose(centroids, new_centroids):
            break
        centroids = new_centroids
    return labels, centroids`,
    pros: [
      'Extremely fast, scalable to millions of rows, and dead simple to implement.',
      'Inertia curve gives a quick visual Elbow Method hint for picking K.',
      'Works brilliantly on compact, spherical, evenly-sized blobs.',
    ],
    cons: [
      'Forces you to guess K upfront.',
      'Fails catastrophically on rings, moons, spirals, or varying-density clusters.',
      'Sensitive to outliers and poor random initialization.',
    ],
    useCases: ['Customer segmentation', 'Color quantization / compression', 'Document topic grouping', 'Anchor box sizing in object detection'],
    takeaway: 'Switch the dataset preset to "Rings" inside the lab — watching K-Means slice two concentric circles right down the middle instantly teaches you why density-based methods like DBSCAN exist!',
  },

  dbscan: {
    intuition: [
      'Instead of assuming clusters are round blobs around a center, DBSCAN defines a cluster as a continuous high-density neighborhood separated by empty low-density gaps.',
      'It only needs two knobs: ε (how far to look around a point) and minPts (how many neighbors make a spot feel crowded). Every point becomes one of three types: Core (crowded), Border (touches a core), or Noise (lonely outlier).',
      'Because density chains connect neighbor to neighbor, DBSCAN effortlessly untangles crescent moons, concentric rings, and arbitrary snakes — while automatically flagging garbage outliers!',
    ],
    equations: [
      {
        label: 'ε-Neighborhood of Point p',
        tex: 'N_\\varepsilon(\\mathbf{p}) = \\{\\mathbf{q} \\in D \\mid d(\\mathbf{p}, \\mathbf{q}) \\le \\varepsilon\\}',
        desc: 'All points sitting inside the radius-ε circle centered at p.',
      },
      {
        label: 'Core Point Condition',
        tex: '|N_\\varepsilon(\\mathbf{p})| \\ge \\text{minPts}',
        desc: 'Only dense core points can seed and expand a new cluster.',
      },
    ],
    steps: [
      { title: 'Check ε-neighborhood', desc: 'Count how many points fall within distance ε of an unvisited point.' },
      { title: 'Flag Noise or Core', desc: 'If fewer than minPts, label Noise (for now); else start a new cluster.' },
      { title: 'Breadth-first expansion', desc: 'Pull in all neighbors; any neighbor that is also a Core keeps expanding.' },
      { title: 'Finish scan', desc: 'Points reachable from a Core become Border points; isolated points remain Noise.' },
    ],
    code: `import numpy as np
from collections import deque

def dbscan(X, eps=0.75, min_pts=4):
    n = len(X)
    labels = np.full(n, -1)  # -1 = noise
    visited = np.zeros(n, dtype=bool)
    cluster_id = 0

    def neighbors(i):
        return np.where(np.linalg.norm(X - X[i], axis=1) <= eps)[0]

    for i in range(n):
        if visited[i]:
            continue
        visited[i] = True
        nbrs = neighbors(i)
        if len(nbrs) < min_pts:
            continue
        labels[i] = cluster_id
        queue = deque(nbrs)
        while queue:
            j = queue.popleft()
            if not visited[j]:
                visited[j] = True
                j_nbrs = neighbors(j)
                if len(j_nbrs) >= min_pts:
                    queue.extend(j_nbrs)
            if labels[j] == -1:
                labels[j] = cluster_id
        cluster_id += 1
    return labels`,
    pros: [
      'No need to specify the number of clusters K upfront.',
      'Discovers arbitrarily curved shapes (moons, rings, snakes).',
      'Built-in outlier / anomaly rejection marks noise cleanly.',
    ],
    cons: [
      'Struggles when different clusters have wildly different densities.',
      'Sensitive to the choice of ε (especially in high dimensions).',
      'Exact naive distance checks cost O(n²) without spatial indexing.',
    ],
    useCases: ['Geospatial hotspot mapping', 'Outlier & fraud detection', 'LiDAR point-cloud segmentation', 'Astronomical galaxy clustering'],
    takeaway: 'Hover any point in our DBSCAN lab to see its live ε-circle — one tiny tweak of ε can either merge two moons together or shatter a cluster into pure noise!',
  },

  pca: {
    intuition: [
      'Principal Component Analysis (PCA) asks: "If I have to shadow-project a cloud of high-dimensional data onto a lower-dimensional flat line or plane, which angle keeps the points as spread out as possible?"',
      'Maximizing the variance of the shadow is mathematically identical to minimizing the squared length of the perpendicular projection errors! Those winning orthogonal directions are the eigenvectors of the covariance matrix.',
      'PC1 captures the single largest variance axis, PC2 captures the largest remaining variance perpendicular to PC1, and eigenvalues tell you exactly how much information each axis preserves.',
    ],
    equations: [
      {
        label: 'Sample Covariance Matrix',
        tex: '\\Sigma = \\frac{1}{n-1} \\tilde{X}^\\top \\tilde{X}, \\qquad \\tilde{X} = X - \\boldsymbol{\\mu}',
        desc: 'Symmetric matrix capturing variance along axes and correlation between features.',
      },
      {
        label: 'Eigen-Decomposition',
        tex: '\\Sigma \\mathbf{v}_k = \\lambda_k \\mathbf{v}_k',
        desc: 'Eigenvector vₖ is principal axis direction; eigenvalue λₖ is its explained variance.',
      },
      {
        label: 'Explained Variance Ratio',
        tex: '\\text{EVR}_k = \\frac{\\lambda_k}{\\sum_{j=1}^d \\lambda_j}',
        desc: 'Percentage of total information preserved when keeping component k.',
      },
    ],
    steps: [
      { title: 'Center the data', desc: 'Subtract the mean μ so the point cloud sits squarely on the origin.' },
      { title: 'Build covariance matrix Σ', desc: 'Measure how features co-vary together.' },
      { title: 'Compute eigenpairs', desc: 'Solve Σv = λv (or SVD of X̃) and sort by descending eigenvalue λ.' },
      { title: 'Project onto top k axes', desc: 'Compute Z = X̃ · Vₖ to drop dimensions with minimal information loss.' },
    ],
    code: `import numpy as np

def pca_fit_transform(X, n_components=1):
    # 1. Center data around zero mean
    mu = X.mean(axis=0)
    Xc = X - mu
    # 2. Covariance matrix & eigen-decomposition
    cov = np.cov(Xc, rowvar=False)
    eigvals, eigvecs = np.linalg.eigh(cov)
    # 3. Sort descending by eigenvalue
    order = np.argsort(eigvals)[::-1]
    eigvals = eigvals[order]
    eigvecs = eigvecs[:, order]
    # 4. Project onto top components
    components = eigvecs[:, :n_components]
    Z = Xc @ components
    evr = eigvals / eigvals.sum()
    return Z, components, evr`,
    pros: [
      'Removes correlated redundancy and accelerates downstream training.',
      'Closed-form linear algebra (SVD) with zero random sensitivity.',
      'Makes high-dimensional datasets human-visualizable in 2D/3D.',
    ],
    cons: [
      'Strictly linear — cannot unroll curved manifolds like Swiss rolls (use UMAP/t-SNE).',
      'Maximizes variance, NOT class separability (labels are ignored).',
      'New principal axes are blends of raw features, reducing interpretability.',
    ],
    useCases: ['Data compression & denoising', '2D visualization of embeddings', 'Collinearity removal', 'Eigenfaces & spectral analysis'],
    takeaway: 'Toggle the PC1 projection lines in the lab and rotate the correlation slider — watch the dashed residual lines shrink to zero right when points align in one crisp direction!',
  },
};
