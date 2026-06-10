'use client';

import { useState, useEffect, useRef, useCallback } from 'react';
import { Bell, Search, LogOut, Loader2, X, ArrowRight, Command } from 'lucide-react';
import { createClient } from '@supabase/supabase-js';
import Image from 'next/image';
import { useRouter } from 'next/navigation';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || '';
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || '';

// All admin panel routes — used by the search engine
const ALL_ROUTES = [
  { name: 'Command Center', path: '/', description: 'Main dashboard & system overview', tags: ['dashboard', 'home', 'overview', 'command'] },
  { name: 'Analytics', path: '/analytics', description: 'Traffic, usage, and performance charts', tags: ['analytics', 'stats', 'charts', 'data', 'graphs'] },
  { name: 'Promotions', path: '/promotions', description: 'Manage banners and promotional content', tags: ['promotions', 'banners', 'ads', 'marketing'] },
  { name: 'Manage Apps', path: '/apps', description: 'App configuration and management', tags: ['apps', 'applications', 'manage', 'config'] },
  { name: 'Logic Modules', path: '/modules', description: 'System logic modules and plugins', tags: ['modules', 'logic', 'plugins', 'system'] },
  { name: 'Manage Books', path: '/books', description: 'Educational books and content library', tags: ['books', 'library', 'content', 'education'] },
  { name: 'Categories', path: '/categories', description: 'Content categories and classification', tags: ['categories', 'classification', 'filter'] },
  { name: 'Test Series', path: '/tests', description: 'Manage test series and assessments', tags: ['tests', 'series', 'assessments', 'exam', 'quiz'] },
  { name: 'Top Achievers', path: '/achievers', description: 'Leaderboard and top performing users', tags: ['achievers', 'leaderboard', 'top', 'ranking'] },
  { name: 'User Approvals', path: '/approvals', description: 'Approve and manage user requests', tags: ['approvals', 'users', 'requests', 'verify'] },
  { name: 'Study Groups', path: '/groups', description: 'Manage student study groups', tags: ['groups', 'study', 'students', 'teams'] },
  { name: 'Notifications', path: '/notifications', description: 'Push notifications and announcements', tags: ['notifications', 'push', 'alerts', 'announcements'] },
  { name: 'API Health', path: '/api-health', description: 'Monitor API status and uptime', tags: ['api', 'health', 'status', 'uptime', 'monitor'] },
  { name: 'API Connector', path: '/api-connector', description: 'Connect and configure external APIs', tags: ['api', 'connector', 'integrate', 'external'] },
  { name: 'API Gallery', path: '/api-gallery', description: 'Browse available API endpoints', tags: ['api', 'gallery', 'endpoints', 'browse'] },
  { name: 'Crash Reports', path: '/crash-reports', description: 'View app crash logs and errors', tags: ['crash', 'reports', 'errors', 'logs', 'bugs'] },
  { name: 'App Manager', path: '/app-version', description: 'Manage app versions and releases', tags: ['version', 'release', 'update', 'manager'] },
  { name: 'Quick Buttons', path: '/quick-buttons', description: 'Shortcut buttons and quick actions', tags: ['quick', 'buttons', 'shortcuts', 'actions'] },
  { name: 'Cache Manager', path: '/cache', description: 'Clear and manage system cache', tags: ['cache', 'clear', 'memory', 'performance'] },
  { name: 'Settings', path: '/settings', description: 'System and application settings', tags: ['settings', 'configuration', 'preferences'] },
  { name: 'Selection Way', path: '/selection-way', description: 'Configure selection flows', tags: ['selection', 'flow', 'onboarding'] },
];

interface SearchResult {
  name: string;
  path: string;
  description: string;
}

export default function Header() {
  const [loggingOut, setLoggingOut] = useState(false);
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<SearchResult[]>([]);
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [notifCount] = useState(3);
  const searchRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const router = useRouter();

  const handleSearch = useCallback((value: string) => {
    setQuery(value);
    setSelectedIndex(0);
    if (!value.trim()) {
      setResults([]);
      return;
    }
    const q = value.toLowerCase();
    const filtered = ALL_ROUTES.filter(
      (r) =>
        r.name.toLowerCase().includes(q) ||
        r.description.toLowerCase().includes(q) ||
        r.tags.some((t) => t.includes(q))
    );
    setResults(filtered.slice(0, 7));
  }, []);

  const navigate = useCallback(
    (path: string) => {
      setQuery('');
      setResults([]);
      setIsSearchOpen(false);
      router.push(path);
    },
    [router]
  );

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setSelectedIndex((i) => Math.min(i + 1, results.length - 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setSelectedIndex((i) => Math.max(i - 1, 0));
    } else if (e.key === 'Enter' && results[selectedIndex]) {
      navigate(results[selectedIndex].path);
    } else if (e.key === 'Escape') {
      setIsSearchOpen(false);
      setQuery('');
      setResults([]);
    }
  };

  // Cmd/Ctrl + K shortcut
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
        e.preventDefault();
        setIsSearchOpen(true);
        setTimeout(() => inputRef.current?.focus(), 50);
      }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, []);

  // Close on outside click
  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (searchRef.current && !searchRef.current.contains(e.target as Node)) {
        setIsSearchOpen(false);
        setQuery('');
        setResults([]);
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  const handleLogout = async () => {
    setLoggingOut(true);
    try {
      const supabase = createClient(supabaseUrl, supabaseAnonKey);
      await supabase.auth.signOut();
      document.cookie = 'sb-auth-token=; path=/; max-age=0';
      window.location.href = '/login';
    } catch {
      window.location.href = '/login';
    }
  };

  return (
    <>
      {/* Liquid Glass Header */}
      <header className="liquid-glass-header h-16 flex items-center justify-between px-6 sticky top-0 z-30">
        {/* Noise texture overlay */}
        <div className="liquid-glass-noise" aria-hidden="true" />

        {/* Logo */}
        <div className="flex items-center gap-3 flex-shrink-0 z-10">
          <Image
            src="https://res.cloudinary.com/dpt91jg72/image/upload/q_auto/f_auto/v1780755718/V_u7jh9x.png"
            alt="VidyaX Logo"
            width={120}
            height={40}
            className="h-9 w-auto object-contain select-none"
            priority
            unoptimized
          />
        </div>

        {/* Search Bar */}
        <div ref={searchRef} className="flex-1 max-w-2xl mx-8 relative z-10">
          <div
            className={`liquid-search-bar group flex items-center gap-3 px-4 py-2.5 rounded-xl cursor-text transition-all duration-300 ${isSearchOpen ? 'liquid-search-active' : ''}`}
            onClick={() => {
              setIsSearchOpen(true);
              inputRef.current?.focus();
            }}
          >
            <Search className="w-4 h-4 text-white/60 flex-shrink-0 transition-colors group-hover:text-white/80" />
            <input
              ref={inputRef}
              type="text"
              id="admin-search"
              aria-label="Search admin panel"
              value={query}
              onChange={(e) => handleSearch(e.target.value)}
              onKeyDown={handleKeyDown}
              onFocus={() => setIsSearchOpen(true)}
              placeholder="Search across admin panel..."
              className="flex-1 bg-transparent outline-none text-sm text-white placeholder-white/50 min-w-0"
              autoComplete="off"
            />
            <div className="flex items-center gap-1 flex-shrink-0">
              {query ? (
                <button
                  onClick={(e) => { e.stopPropagation(); setQuery(''); setResults([]); }}
                  className="p-0.5 rounded-md text-white/50 hover:text-white transition-colors"
                  aria-label="Clear search"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              ) : (
                <kbd className="hidden sm:flex items-center gap-0.5 text-[10px] font-medium text-white/40 bg-white/10 px-1.5 py-0.5 rounded-md border border-white/10">
                  <Command className="w-2.5 h-2.5" />K
                </kbd>
              )}
            </div>
          </div>

          {/* Search Dropdown */}
          {isSearchOpen && (results.length > 0 || query.trim()) && (
            <div className="liquid-dropdown absolute top-full mt-2 left-0 right-0 rounded-2xl overflow-hidden shadow-2xl">
              {results.length === 0 ? (
                <div className="px-5 py-4 text-sm text-white/50 text-center">
                  No results for &quot;{query}&quot;
                </div>
              ) : (
                <ul role="listbox" aria-label="Search results">
                  {results.map((r, i) => (
                    <li
                      key={r.path}
                      role="option"
                      aria-selected={i === selectedIndex}
                      onMouseEnter={() => setSelectedIndex(i)}
                      onClick={() => navigate(r.path)}
                      className={`search-result-item flex items-center gap-3 px-4 py-3 cursor-pointer transition-all duration-150 ${
                        i === selectedIndex ? 'search-result-active' : ''
                      }`}
                    >
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-semibold text-white truncate">{r.name}</p>
                        <p className="text-xs text-white/50 truncate">{r.description}</p>
                      </div>
                      <ArrowRight className={`w-3.5 h-3.5 flex-shrink-0 transition-all ${i === selectedIndex ? 'text-white translate-x-0.5' : 'text-white/30'}`} />
                    </li>
                  ))}
                </ul>
              )}
              <div className="px-4 py-2 border-t border-white/10 flex gap-3 text-[10px] text-white/30">
                <span>↑↓ Navigate</span>
                <span>↵ Select</span>
                <span>Esc Close</span>
              </div>
            </div>
          )}
        </div>

        {/* Actions */}
        <div className="flex items-center gap-2 z-10">
          {/* Notification Bell */}
          <button
            id="header-notifications-btn"
            aria-label={`Notifications (${notifCount} unread)`}
            className="liquid-icon-btn relative p-2.5 rounded-xl transition-all duration-200"
          >
            <Bell className="w-4.5 h-4.5 text-white/80" aria-hidden="true" />
            {notifCount > 0 && (
              <span className="absolute top-1.5 right-1.5 w-2 h-2 bg-red-400 rounded-full shadow-lg shadow-red-500/50 animate-pulse border border-white/30" />
            )}
          </button>

          {/* Divider */}
          <div className="w-px h-6 bg-white/20 mx-1" />

          {/* Logout */}
          <button
            id="header-logout-btn"
            onClick={handleLogout}
            disabled={loggingOut}
            aria-label="Logout"
            title="Logout"
            className="liquid-icon-btn flex items-center gap-2 px-3 py-2 rounded-xl transition-all duration-200 text-white/70 hover:text-red-300"
          >
            {loggingOut
              ? <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
              : <LogOut className="w-4 h-4" aria-hidden="true" />
            }
            <span className="text-xs font-medium hidden sm:block">Logout</span>
          </button>
        </div>
      </header>

      {/* Styles */}
      <style jsx global>{`
        /* =============================================
           LIQUID GLASS HEADER — Pure CSS Implementation
           ============================================= */

        .liquid-glass-header {
          position: sticky;
          background: linear-gradient(
            135deg,
            rgba(0, 10, 195, 0.18) 0%,
            rgba(14, 36, 200, 0.14) 30%,
            rgba(80, 0, 200, 0.10) 60%,
            rgba(0, 10, 195, 0.16) 100%
          );
          backdrop-filter: blur(24px) saturate(200%) brightness(1.1);
          -webkit-backdrop-filter: blur(24px) saturate(200%) brightness(1.1);
          border-bottom: 1px solid rgba(255, 255, 255, 0.15);
          box-shadow:
            0 1px 0 rgba(255, 255, 255, 0.12) inset,
            0 -1px 0 rgba(0, 10, 195, 0.1) inset,
            0 8px 32px rgba(0, 10, 195, 0.12),
            0 2px 8px rgba(0, 0, 0, 0.08);
        }

        /* Noise texture for realistic glass */
        .liquid-glass-noise {
          position: absolute;
          inset: 0;
          background-image: url("data:image/svg+xml,%3Csvg viewBox='0 0 256 256' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='noise'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='4' stitchTiles='stitch'/%3E%3CfeColorMatrix type='saturate' values='0'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23noise)' opacity='0.04'/%3E%3C/svg%3E");
          background-repeat: repeat;
          background-size: 128px 128px;
          opacity: 0.5;
          pointer-events: none;
          border-radius: inherit;
        }

        /* Shimmer highlight sweep */
        .liquid-glass-header::before {
          content: '';
          position: absolute;
          inset: 0;
          background: linear-gradient(
            105deg,
            transparent 30%,
            rgba(255, 255, 255, 0.06) 50%,
            transparent 70%
          );
          background-size: 200% 100%;
          animation: shimmer-sweep 8s ease-in-out infinite;
          pointer-events: none;
        }

        /* Top edge specular highlight */
        .liquid-glass-header::after {
          content: '';
          position: absolute;
          top: 0;
          left: 0;
          right: 0;
          height: 1px;
          background: linear-gradient(
            90deg,
            transparent 0%,
            rgba(255, 255, 255, 0.4) 20%,
            rgba(255, 255, 255, 0.6) 50%,
            rgba(255, 255, 255, 0.4) 80%,
            transparent 100%
          );
        }

        @keyframes shimmer-sweep {
          0%, 100% { background-position: -200% 0; }
          50% { background-position: 200% 0; }
        }

        /* Search Bar Glass */
        .liquid-search-bar {
          background: rgba(255, 255, 255, 0.08);
          border: 1px solid rgba(255, 255, 255, 0.15);
          box-shadow:
            0 1px 0 rgba(255, 255, 255, 0.1) inset,
            0 2px 8px rgba(0, 0, 0, 0.1);
          transition: all 0.25s cubic-bezier(0.4, 0, 0.2, 1);
        }

        .liquid-search-bar:hover {
          background: rgba(255, 255, 255, 0.12);
          border-color: rgba(255, 255, 255, 0.25);
          box-shadow:
            0 1px 0 rgba(255, 255, 255, 0.15) inset,
            0 4px 16px rgba(0, 10, 195, 0.15);
        }

        .liquid-search-active {
          background: rgba(255, 255, 255, 0.14) !important;
          border-color: rgba(255, 255, 255, 0.35) !important;
          box-shadow:
            0 1px 0 rgba(255, 255, 255, 0.2) inset,
            0 0 0 3px rgba(255, 255, 255, 0.08),
            0 8px 32px rgba(0, 10, 195, 0.2) !important;
        }

        /* Dropdown Glass */
        .liquid-dropdown {
          background: linear-gradient(
            160deg,
            rgba(5, 20, 180, 0.80) 0%,
            rgba(15, 10, 160, 0.85) 100%
          );
          backdrop-filter: blur(32px) saturate(200%);
          -webkit-backdrop-filter: blur(32px) saturate(200%);
          border: 1px solid rgba(255, 255, 255, 0.18);
          box-shadow:
            0 1px 0 rgba(255, 255, 255, 0.12) inset,
            0 24px 64px rgba(0, 0, 0, 0.35),
            0 8px 24px rgba(0, 10, 195, 0.3);
          animation: dropdown-in 0.18s cubic-bezier(0.4, 0, 0.2, 1);
        }

        @keyframes dropdown-in {
          from {
            opacity: 0;
            transform: translateY(-6px) scale(0.98);
          }
          to {
            opacity: 1;
            transform: translateY(0) scale(1);
          }
        }

        .search-result-item {
          border-bottom: 1px solid rgba(255, 255, 255, 0.06);
        }

        .search-result-item:last-child {
          border-bottom: none;
        }

        .search-result-active {
          background: rgba(255, 255, 255, 0.12);
        }

        /* Icon Buttons Glass */
        .liquid-icon-btn {
          background: rgba(255, 255, 255, 0.07);
          border: 1px solid rgba(255, 255, 255, 0.12);
          box-shadow: 0 1px 0 rgba(255, 255, 255, 0.08) inset;
          transition: all 0.2s cubic-bezier(0.4, 0, 0.2, 1);
        }

        .liquid-icon-btn:hover {
          background: rgba(255, 255, 255, 0.15);
          border-color: rgba(255, 255, 255, 0.22);
          transform: translateY(-1px);
          box-shadow:
            0 1px 0 rgba(255, 255, 255, 0.15) inset,
            0 4px 12px rgba(0, 0, 0, 0.15);
        }

        .liquid-icon-btn:active {
          transform: translateY(0);
          box-shadow: 0 1px 0 rgba(255, 255, 255, 0.08) inset;
        }

        .liquid-icon-btn:disabled {
          opacity: 0.5;
          cursor: not-allowed;
          transform: none;
        }
      `}</style>
    </>
  );
}
