import { useState, useEffect } from 'react';
import {
  Activity,
  Lightbulb,
  Sigma,
  Code2,
  Scale,
  CheckCircle2,
  ArrowLeft,
  ArrowRight,
  ThumbsUp,
  AlertTriangle,
  Sparkles,
} from 'lucide-react';
import { ALGORITHMS_META, CATEGORIES } from '../data/algorithmsMeta';
import { ML_CONTENT } from '../data/mlContent';
import { DL_CONTENT } from '../data/dlContent';
import { VISUALIZER_MAP } from '../visualizers';
import { MathBlock } from './MathBlock';
import { CodeBlock } from './CodeBlock';

const ALL_CONTENT = { ...ML_CONTENT, ...DL_CONTENT };

const TABS = [
  { id: 'lab', label: 'Interactive Lab', icon: Activity },
  { id: 'intuition', label: 'Intuition & Steps', icon: Lightbulb },
  { id: 'math', label: 'Math & Equations', icon: Sigma },
  { id: 'code', label: 'From-Scratch Code', icon: Code2 },
  { id: 'tradeoffs', label: 'Pros, Cons & Uses', icon: Scale },
];

export function AlgorithmView({ id, mastered, onToggleMastered, onSelect, onGoHome }) {
  const [tab, setTab] = useState('lab');

  useEffect(() => {
    setTab('lab');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [id]);

  const idx = ALGORITHMS_META.findIndex((a) => a.id === id);
  const meta = ALGORITHMS_META[idx];
  const content = ALL_CONTENT[id];
  const cat = CATEGORIES.find((c) => c.id === meta?.category);
  const Visualizer = VISUALIZER_MAP[id];

  if (!meta || !content) return null;

  const isDone = mastered.includes(id);
  const prev = idx > 0 ? ALGORITHMS_META[idx - 1] : null;
  const next = idx < ALGORITHMS_META.length - 1 ? ALGORITHMS_META[idx + 1] : null;

  return (
    <div className="main-content fade-up" key={id}>
      <div className="algo-view">
        {/* Header */}
        <div className="algo-hero-header">
          <div>
            <div className="algo-breadcrumb">
              <button type="button" onClick={onGoHome}>Atlas</button>
              <span>/</span>
              <span>{cat?.shortTitle}</span>
              <span>/</span>
              <span style={{ color: meta.accent }}>#{meta.num}</span>
            </div>
            <div className="algo-title-row">
              <h1 className="algo-page-title">{meta.title}</h1>
              <span className="track-badge" style={{ color: meta.accent }}>
                {meta.track} · {meta.difficulty}
              </span>
            </div>
            <p className="algo-tagline">{meta.shortDesc}</p>
          </div>

          <button
            type="button"
            className={`mastery-btn ${isDone ? 'done' : ''}`}
            onClick={() => onToggleMastered(id)}
          >
            <CheckCircle2 size={16} />
            {isDone ? 'Mastered' : 'Mark Mastered'}
          </button>
        </div>

        {/* Section Tabs */}
        <div className="view-tabs" role="tablist">
          {TABS.map((t) => {
            const Icon = t.icon;
            return (
              <button
                key={t.id}
                type="button"
                role="tab"
                aria-selected={tab === t.id}
                className={`view-tab ${tab === t.id ? 'active' : ''}`}
                onClick={() => setTab(t.id)}
              >
                <Icon size={15} />
                {t.label}
              </button>
            );
          })}
        </div>

        {/* Tab Content */}
        {tab === 'lab' && (
          <div className="content-stack fade-up">
            {Visualizer ? <Visualizer /> : null}
            <div className="takeaway-banner">
              <div className="takeaway-kicker">
                <Sparkles size={12} style={{ verticalAlign: -1, marginRight: 6 }} />
                Sanket’s Core Takeaway
              </div>
              <p>{content.takeaway}</p>
            </div>
          </div>
        )}

        {tab === 'intuition' && (
          <div className="content-stack fade-up">
            <div className="info-card">
              <h3>
                <Lightbulb size={18} color="#35D8FF" />
                Visual Intuition — How It Actually Works
              </h3>
              {content.intuition.map((para, i) => (
                <p key={i}>{para}</p>
              ))}
            </div>
            <div className="info-card">
              <h3>Step-by-Step Algorithm Flow</h3>
              <div className="steps-list">
                {content.steps.map((st, i) => (
                  <div key={i} className="step-row">
                    <div className="step-num">{i + 1}</div>
                    <div className="step-body">
                      <strong>{st.title}</strong>
                      <span>{st.desc}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {tab === 'math' && (
          <div className="content-stack fade-up">
            <div className="info-card">
              <h3>
                <Sigma size={18} color="#B27CFF" />
                Exact Mathematical Formulation
              </h3>
              <p>Every equation below powers the live simulation in the Interactive Lab tab.</p>
              {content.equations.map((eq, i) => (
                <div key={i} className="eq-card">
                  <div className="eq-label">{eq.label}</div>
                  <MathBlock tex={eq.tex} block />
                  <div className="eq-desc">{eq.desc}</div>
                </div>
              ))}
            </div>
          </div>
        )}

        {tab === 'code' && (
          <div className="content-stack fade-up">
            <div className="info-card">
              <h3>
                <Code2 size={18} color="#22E5A8" />
                Clean Python / NumPy Implementation
              </h3>
              <p style={{ marginBottom: 14 }}>
                Readable, minimal reference code showing the core mechanics without heavy boilerplate.
              </p>
              <CodeBlock code={content.code} filename={`${id.replace(/-/g, '_')}.py`} />
            </div>
          </div>
        )}

        {tab === 'tradeoffs' && (
          <div className="content-stack fade-up">
            <div className="two-col-grid">
              <div className="info-card">
                <h3 style={{ color: '#22E5A8' }}>
                  <ThumbsUp size={17} /> Strengths
                </h3>
                <ul className="bullet-list">
                  {content.pros.map((p, i) => (
                    <li key={i}>
                      <span style={{ color: '#22E5A8', fontWeight: 700 }}>+</span>
                      <span>{p}</span>
                    </li>
                  ))}
                </ul>
              </div>
              <div className="info-card">
                <h3 style={{ color: '#FF4D6A' }}>
                  <AlertTriangle size={17} /> Limitations
                </h3>
                <ul className="bullet-list">
                  {content.cons.map((c, i) => (
                    <li key={i}>
                      <span style={{ color: '#FF4D6A', fontWeight: 700 }}>−</span>
                      <span>{c}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            <div className="info-card">
              <h3>Real-World Use Cases</h3>
              <div className="tag-row" style={{ marginBottom: 16 }}>
                {content.useCases.map((u, i) => (
                  <span key={i} className="chip">
                    {u}
                  </span>
                ))}
              </div>
              <div className="tag-row">
                <span className="chip" style={{ color: meta.accent, borderColor: 'rgba(53,216,255,0.3)' }}>
                  Time Complexity: {meta.complexity}
                </span>
                {meta.tags.map((tag) => (
                  <span key={tag} className="chip" style={{ fontFamily: 'var(--font-mono)', fontSize: 11, color: 'var(--text-2)' }}>
                    #{tag}
                  </span>
                ))}
              </div>
            </div>

            <div className="takeaway-banner">
              <div className="takeaway-kicker">Interview &amp; Practice Tip</div>
              <p>{content.takeaway}</p>
            </div>
          </div>
        )}

        {/* Prev / Next Pager */}
        <div className="algo-pager">
          {prev ? (
            <button type="button" className="pager-btn" onClick={() => onSelect(prev.id)}>
              <span className="pager-dir">
                <ArrowLeft size={13} /> Previous Lab
              </span>
              <span className="pager-name">
                {prev.num}. {prev.title}
              </span>
            </button>
          ) : (
            <div />
          )}
          {next ? (
            <button type="button" className="pager-btn next" onClick={() => onSelect(next.id)}>
              <span className="pager-dir">
                Next Lab <ArrowRight size={13} />
              </span>
              <span className="pager-name">
                {next.num}. {next.title}
              </span>
            </button>
          ) : (
            <div />
          )}
        </div>
      </div>
    </div>
  );
}
