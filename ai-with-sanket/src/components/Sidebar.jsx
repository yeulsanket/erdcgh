import { CheckCircle2, Home } from 'lucide-react';
import { CATEGORIES, ALGORITHMS_META } from '../data/algorithmsMeta';

export function Sidebar({ activeId, mastered, open, onSelect, onGoHome, onClose }) {
  const pct = Math.round((mastered.length / ALGORITHMS_META.length) * 100);

  return (
    <>
      <div className={`sidebar-backdrop ${open ? 'open' : ''}`} onClick={onClose} />
      <aside className={`sidebar ${open ? 'open' : ''}`} aria-label="Algorithm curriculum">
        <button
          type="button"
          className={`sidebar-item ${!activeId ? 'active' : ''}`}
          onClick={() => {
            onGoHome();
            onClose();
          }}
        >
          <Home size={15} />
          <span className="sidebar-item-title">Visual Atlas Home</span>
        </button>

        <div className="sidebar-progress">
          <div className="sidebar-progress-head">
            <span>Mastery Progress</span>
            <span>{pct}%</span>
          </div>
          <div className="progress-bar-track">
            <div className="progress-bar-fill" style={{ width: `${pct}%` }} />
          </div>
        </div>

        {CATEGORIES.map((cat) => {
          const items = ALGORITHMS_META.filter((a) => a.category === cat.id);
          return (
            <div key={cat.id} className="sidebar-group">
              <div className="sidebar-group-title">
                <span>{cat.shortTitle}</span>
                <span>{items.length}</span>
              </div>
              {items.map((alg) => {
                const isDone = mastered.includes(alg.id);
                const isActive = activeId === alg.id;
                return (
                  <button
                    key={alg.id}
                    type="button"
                    className={`sidebar-item ${isActive ? 'active' : ''}`}
                    onClick={() => {
                      onSelect(alg.id);
                      onClose();
                    }}
                  >
                    <span className="sidebar-dot" style={{ background: cat.color }} />
                    <span className="sidebar-item-title">{alg.title}</span>
                    {isDone && <CheckCircle2 size={14} className="sidebar-check" />}
                  </button>
                );
              })}
            </div>
          );
        })}
      </aside>
    </>
  );
}
