import { ArrowRight, CheckCircle2, Play, Sparkles, Compass } from 'lucide-react';
import { CATEGORIES, ALGORITHMS_META } from '../data/algorithmsMeta';
import { HeroCanvas } from './HeroCanvas';

export function LandingView({ trackFilter, setTrackFilter, mastered, onSelectAlgorithm }) {
  const visibleCats = CATEGORIES.filter((c) => trackFilter === 'ALL' || c.track === trackFilter);

  const scrollToAtlas = () => {
    document.getElementById('atlas')?.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <div className="main-content landing fade-up">
      {/* Editorial Hero */}
      <section className="hero">
        <div>
          <div className="hero-badge">
            <Sparkles size={13} />
            AI with Sanket · Interactive Visual Atlas
          </div>
          <h1 className="hero-title">
            See every ML &amp; DL algorithm <span className="grad">actually think.</span>
          </h1>
          <p className="hero-desc">
            Stop memorizing formulas blindly. Play with live in-browser simulations for 19 core Machine Learning and Deep Learning algorithms — paired with crisp intuition, real KaTeX math, and clean from-scratch Python code.
          </p>
          <div className="hero-actions">
            <button
              type="button"
              className="btn-primary"
              onClick={() => onSelectAlgorithm('linear-regression')}
            >
              <Play size={15} /> Launch Interactive Lab
            </button>
            <button type="button" className="btn-secondary" onClick={scrollToAtlas}>
              <Compass size={15} /> Explore All 19 Algorithms
            </button>
          </div>

          <div className="hero-stats">
            <div>
              <div className="hero-stat-val">
                19<span>+</span>
              </div>
              <div className="hero-stat-lbl">Live Visual Labs</div>
            </div>
            <div>
              <div className="hero-stat-val">
                100<span>%</span>
              </div>
              <div className="hero-stat-lbl">Real Browser Math</div>
            </div>
            <div>
              <div className="hero-stat-val">
                {mastered.length}<span>/19</span>
              </div>
              <div className="hero-stat-lbl">Mastered by You</div>
            </div>
          </div>
        </div>

        <HeroCanvas />
      </section>

      {/* Filterable Algorithm Atlas */}
      <section id="atlas" className="atlas-section">
        <div className="atlas-header">
          <div>
            <div className="section-kicker">Complete Curriculum</div>
            <h2 className="section-title">ML &amp; DL Visual Atlas</h2>
          </div>
          <div className="filter-tabs" role="tablist" aria-label="Filter algorithms">
            {[
              { id: 'ALL', label: 'All (19)' },
              { id: 'ML', label: 'Machine Learning (11)' },
              { id: 'DL', label: 'Deep Learning (8)' },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                className={`filter-tab ${trackFilter === tab.id ? 'active' : ''}`}
                onClick={() => setTrackFilter(tab.id)}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {visibleCats.map((cat) => {
          const items = ALGORITHMS_META.filter((a) => a.category === cat.id);
          return (
            <div key={cat.id} className="algo-group-block">
              <div className="algo-group-heading">
                <span className="sidebar-dot" style={{ width: 10, height: 10, background: cat.color, opacity: 1 }} />
                <h3>{cat.title}</h3>
                <span className="algo-group-count">{items.length} Labs</span>
              </div>

              <div className="algo-grid">
                {items.map((alg) => {
                  const isDone = mastered.includes(alg.id);
                  return (
                    <button
                      key={alg.id}
                      type="button"
                      className="algo-card"
                      style={{ '--accent-color': alg.accent }}
                      onClick={() => onSelectAlgorithm(alg.id)}
                    >
                      <div className="algo-card-top">
                        <span className="algo-card-num">{alg.num}</span>
                        {isDone ? (
                          <span className="algo-card-badge done">
                            <CheckCircle2 size={13} /> Mastered
                          </span>
                        ) : (
                          <span className="algo-card-badge">{alg.difficulty}</span>
                        )}
                      </div>
                      <h4 className="algo-card-title">{alg.title}</h4>
                      <p className="algo-card-sub">{alg.shortDesc}</p>
                      <div className="algo-card-footer">
                        <span>{alg.complexity}</span>
                        <span className="algo-card-cta">
                          Open Lab <ArrowRight size={13} />
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })}
      </section>

      <footer className="site-footer">
        <div>
          Built for visual thinkers — <strong>AI with Sanket</strong>
        </div>
        <div>All simulations run 100% locally in your browser using Canvas2D, SVG &amp; KaTeX.</div>
      </footer>
    </div>
  );
}
