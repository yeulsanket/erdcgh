import { Menu, Search, CheckCircle2 } from 'lucide-react';
import { ALGORITHMS_META } from '../data/algorithmsMeta';

export function TopNav({ view, trackFilter, onGoHome, onSelectTrack, onOpenSearch, onToggleMenu, masteredCount }) {
  return (
    <header className="topbar">
      <div className="topbar-left">
        <button type="button" className="mobile-menu-btn" onClick={onToggleMenu} aria-label="Toggle algorithm menu">
          <Menu size={18} />
        </button>
        <button type="button" className="brand-btn" onClick={onGoHome}>
          <div className="brand-icon">
            <svg width="20" height="20" viewBox="0 0 64 64" fill="none">
              <path d="M16 44 L32 16 L48 44" stroke="#35D8FF" strokeWidth="5.5" strokeLinecap="round" strokeLinejoin="round" />
              <circle cx="32" cy="16" r="6" fill="#070B14" stroke="#35D8FF" strokeWidth="4.5" />
              <circle cx="16" cy="44" r="6" fill="#070B14" stroke="#22E5A8" strokeWidth="4.5" />
              <circle cx="48" cy="44" r="6" fill="#070B14" stroke="#B27CFF" strokeWidth="4.5" />
            </svg>
          </div>
          <div className="brand-text">
            <span className="brand-name">
              AI with <span>Sanket</span>
            </span>
            <span className="brand-sub">Visual ML & DL Lab</span>
          </div>
        </button>
      </div>

      <nav className="topbar-nav" aria-label="Primary tracks">
        <button
          type="button"
          className={`nav-pill ${view === 'home' && trackFilter === 'ALL' ? 'active' : ''}`}
          onClick={() => onSelectTrack('ALL')}
        >
          All Algorithms
        </button>
        <button
          type="button"
          className={`nav-pill ${trackFilter === 'ML' ? 'active' : ''}`}
          onClick={() => onSelectTrack('ML')}
        >
          Machine Learning
        </button>
        <button
          type="button"
          className={`nav-pill ${trackFilter === 'DL' ? 'active' : ''}`}
          onClick={() => onSelectTrack('DL')}
        >
          Deep Learning
        </button>
      </nav>

      <div className="topbar-right">
        <button type="button" className="search-trigger" onClick={onOpenSearch}>
          <Search size={14} />
          <span>Search algorithms…</span>
          <kbd>Ctrl K</kbd>
        </button>
        <div className="progress-chip" title="Algorithms marked as mastered">
          <CheckCircle2 size={14} />
          <span>
            {masteredCount}/{ALGORITHMS_META.length}
          </span>
        </div>
      </div>
    </header>
  );
}
