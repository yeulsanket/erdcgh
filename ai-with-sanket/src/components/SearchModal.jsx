import { useState, useEffect, useRef } from 'react';
import { Search, ArrowRight, X } from 'lucide-react';
import { ALGORITHMS_META } from '../data/algorithmsMeta';

export function SearchModal({ open, onClose, onSelect }) {
  const [query, setQuery] = useState('');
  const inputRef = useRef(null);

  useEffect(() => {
    if (open) {
      setQuery('');
      setTimeout(() => inputRef.current?.focus(), 20);
    }
  }, [open]);

  if (!open) return null;

  const q = query.trim().toLowerCase();
  const matches = ALGORITHMS_META.filter((a) => {
    if (!q) return true;
    return (
      a.title.toLowerCase().includes(q) ||
      a.shortDesc.toLowerCase().includes(q) ||
      a.track.toLowerCase().includes(q) ||
      a.tags.some((t) => t.toLowerCase().includes(q))
    );
  });

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="search-modal" onClick={(e) => e.stopPropagation()}>
        <div className="search-input-wrap">
          <Search size={18} color="#35D8FF" />
          <input
            ref={inputRef}
            className="search-input"
            placeholder="Search any ML or DL algorithm, concept, or equation…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Escape') onClose();
              if (e.key === 'Enter' && matches[0]) {
                onSelect(matches[0].id);
                onClose();
              }
            }}
          />
          <button type="button" onClick={onClose} style={{ color: 'var(--text-2)' }}>
            <X size={18} />
          </button>
        </div>

        <div className="search-results">
          {matches.length === 0 ? (
            <div style={{ padding: 28, textAlign: 'center', color: 'var(--text-2)', fontSize: 13 }}>
              No algorithm found for “{query}”. Try “attention”, “kernel”, “clustering”, or “adam”.
            </div>
          ) : (
            matches.map((alg) => (
              <button
                key={alg.id}
                type="button"
                className="search-result-item"
                onClick={() => {
                  onSelect(alg.id);
                  onClose();
                }}
              >
                <span className="algo-card-num" style={{ '--accent-color': alg.accent }}>
                  {alg.num}
                </span>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div className="search-res-title">{alg.title}</div>
                  <div className="search-res-sub">{alg.shortDesc}</div>
                </div>
                <ArrowRight size={15} color="var(--text-3)" />
              </button>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
