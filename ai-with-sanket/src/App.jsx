import { useState, useEffect } from 'react';
import { TopNav } from './components/TopNav';
import { Sidebar } from './components/Sidebar';
import { SearchModal } from './components/SearchModal';
import { LandingView } from './components/LandingView';
import { AlgorithmView } from './components/AlgorithmView';

const STORAGE_KEY = 'ai_with_sanket_mastered_v1';

function loadMastered() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

export default function App() {
  const [activeId, setActiveId] = useState(null);
  const [trackFilter, setTrackFilter] = useState('ALL');
  const [searchOpen, setSearchOpen] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [mastered, setMastered] = useState(loadMastered);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(mastered));
    } catch {
      // Storage unavailable
    }
  }, [mastered]);

  useEffect(() => {
    const onKey = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen((s) => !s);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const toggleMastered = (id) => {
    setMastered((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const handleSelectTrack = (track) => {
    setActiveId(null);
    setTrackFilter(track);
    setTimeout(() => {
      document.getElementById('atlas')?.scrollIntoView({ behavior: 'smooth' });
    }, 40);
  };

  return (
    <div>
      <TopNav
        view={activeId ? 'algo' : 'home'}
        trackFilter={trackFilter}
        onGoHome={() => {
          setActiveId(null);
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
        onSelectTrack={handleSelectTrack}
        onOpenSearch={() => setSearchOpen(true)}
        onToggleMenu={() => setSidebarOpen((o) => !o)}
        masteredCount={mastered.length}
      />

      <div className="app-shell">
        {activeId ? (
          <Sidebar
            activeId={activeId}
            mastered={mastered}
            open={sidebarOpen}
            onSelect={setActiveId}
            onGoHome={() => setActiveId(null)}
            onClose={() => setSidebarOpen(false)}
          />
        ) : (
          // Keep mobile drawer accessible from landing too if opened
          sidebarOpen && (
            <Sidebar
              activeId={null}
              mastered={mastered}
              open={sidebarOpen}
              onSelect={setActiveId}
              onGoHome={() => setActiveId(null)}
              onClose={() => setSidebarOpen(false)}
            />
          )
        )}

        {activeId ? (
          <AlgorithmView
            id={activeId}
            mastered={mastered}
            onToggleMastered={toggleMastered}
            onSelect={setActiveId}
            onGoHome={() => setActiveId(null)}
          />
        ) : (
          <LandingView
            trackFilter={trackFilter}
            setTrackFilter={setTrackFilter}
            mastered={mastered}
            onSelectAlgorithm={setActiveId}
          />
        )}
      </div>

      <SearchModal
        open={searchOpen}
        onClose={() => setSearchOpen(false)}
        onSelect={setActiveId}
      />
    </div>
  );
}
