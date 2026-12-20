import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  Bell,
  BrainCircuit,
  Droplets,
  FileText,
  Globe2,
  Home,
  LayoutDashboard,
  Layers,
  LogIn,
  LogOut,
  Menu,
  Search,
  Settings,
  ShieldCheck,
  TrendingUp,
  User,
  Wind,
  X,
} from 'lucide-react';
import TerraQuantLogo from '../assets/TerraQuantLogo.jsx';
import { useAuth } from '../hooks/useAuth.jsx';
import { fetchSystemActivity } from '../services/api.js';
import { Badge } from '../components/ui/index.jsx';

export const SIDEBAR_ITEMS = [
  { label: 'Overview', to: '/', icon: Home, keywords: 'home hero intro overview' },
  { label: 'Dashboard', to: '/dashboard', icon: LayoutDashboard, keywords: 'summary charts metrics overview' },
  { label: 'Water Analysis', to: '/water-analysis', icon: Droplets, keywords: 'water csv bis lead arsenic mercury cadmium chromium ph tds' },
  { label: 'Soil Analysis', to: '/soil-analysis', icon: Layers, keywords: 'soil csv ccme heavy metals contamination' },
  { label: 'Air Analysis', to: '/air-analysis', icon: Wind, keywords: 'air aqi cpcb pm2.5 pm10 no2 so2 co o3' },
  { label: 'AI Prediction', to: '/prediction', icon: BrainCircuit, keywords: 'predict risk model estimate' },
  { label: 'Global Map', to: '/map', icon: Globe2, keywords: 'map markers world geospatial' },
  { label: 'Trend Analysis', to: '/trends', icon: TrendingUp, keywords: 'history chart trend comparison' },
  { label: 'Recommendations', to: '/recommendations', icon: ShieldCheck, keywords: 'prevention mitigation guidance' },
  { label: 'Reports', to: '/reports', icon: FileText, keywords: 'export csv print summary report' },
  { label: 'Settings', to: '/settings', icon: Settings, keywords: 'settings backend server status preferences' },
];

export default function AppLayout() {
  const navigate = useNavigate();
  const { user, isAuthenticated, signOut } = useAuth();
  const [activityLog, setActivityLog] = useState([]);

  useEffect(() => {
    fetchSystemActivity()
      .then((res) => setActivityLog(res.items || []))
      .catch(() => setActivityLog([]));
  }, []);

  const [mobileOpen, setMobileOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchOpen, setSearchOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);

  const searchRef = useRef(null);
  const notifRef = useRef(null);
  const profileRef = useRef(null);

  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        setMobileOpen(false);
        setSearchOpen(false);
        setNotifOpen(false);
        setProfileOpen(false);
      }
    };
    const onClickOutside = (e) => {
      if (searchRef.current && !searchRef.current.contains(e.target)) {
        setSearchOpen(false);
      }
      if (notifRef.current && !notifRef.current.contains(e.target)) {
        setNotifOpen(false);
      }
      if (profileRef.current && !profileRef.current.contains(e.target)) {
        setProfileOpen(false);
      }
    };
    document.addEventListener('keydown', onKeyDown);
    document.addEventListener('mousedown', onClickOutside);
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('mousedown', onClickOutside);
    };
  }, []);

  const searchResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return SIDEBAR_ITEMS.slice(0, 6);
    return SIDEBAR_ITEMS.filter(
      (item) =>
        item.label.toLowerCase().includes(q) ||
        item.keywords.includes(q),
    );
  }, [searchQuery]);

  const handleSelectSearch = (to) => {
    navigate(to);
    setSearchQuery('');
    setSearchOpen(false);
  };

  const sidebarContent = (
    <div className="flex h-full flex-col">
      <div className="flex items-center justify-between border-b border-[#A8B8BE]/12 px-5 py-4">
        <Link
          to="/"
          onClick={() => setMobileOpen(false)}
          className="rounded-lg focus-visible:outline-2 focus-visible:outline-[#62BBD0]"
        >
          <TerraQuantLogo size={34} showText />
        </Link>
        <button
          type="button"
          onClick={() => setMobileOpen(false)}
          aria-label="Close navigation menu"
          className="rounded-lg p-1.5 text-[#A8B8BE] hover:bg-[#223740] hover:text-[#E5EEF0] lg:hidden"
        >
          <X className="h-5 w-5" aria-hidden="true" />
        </button>
      </div>

      <nav
        aria-label="Primary Sidebar Navigation"
        className="flex-1 space-y-1 overflow-y-auto px-3 py-5"
      >
        <p className="px-3 pb-2 text-[10px] font-semibold uppercase tracking-[0.16em] text-[#A8B8BE]/70">
          Platform Modules
        </p>
        {SIDEBAR_ITEMS.map(({ label, to, icon: Icon }) => (
          <NavLink
            key={to}
            to={to}
            end={to === '/'}
            onClick={() => setMobileOpen(false)}
            className={({ isActive }) =>
              `group flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition focus-visible:outline-2 focus-visible:outline-[#62BBD0] ${
                isActive
                  ? 'bg-[#223740] text-[#E5EEF0] ring-1 ring-[#159F91]/45'
                  : 'text-[#A8B8BE] hover:bg-[#1B2B34] hover:text-[#E5EEF0]'
              }`
            }
          >
            {({ isActive }) => (
              <>
                <span
                  className={`h-4 w-0.5 rounded-full transition ${
                    isActive ? 'bg-[#159F91]' : 'bg-transparent'
                  }`}
                  aria-hidden="true"
                />
                <Icon
                  className={`h-4 w-4 shrink-0 transition ${
                    isActive ? 'text-[#62BBD0]' : 'text-[#A8B8BE]/80 group-hover:text-[#62BBD0]'
                  }`}
                  aria-hidden="true"
                />
                <span>{label}</span>
              </>
            )}
          </NavLink>
        ))}
      </nav>
    </div>
  );

  return (
    <div className="tq-topo-canvas flex min-h-screen text-[#E5EEF0]">
      {/* Dark Blue-Grey Desktop Sidebar */}
      <aside className="tq-no-print tq-sidebar sticky top-0 hidden h-screen w-64 shrink-0 lg:block">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="tq-no-print fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-[#111B23]/80 backdrop-blur-xs"
            onClick={() => setMobileOpen(false)}
            aria-hidden="true"
          />
          <aside className="tq-sidebar relative z-10 flex h-full w-72 max-w-[85vw] flex-col shadow-2xl">
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Main Content Shell */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="tq-no-print tq-header-glass sticky top-0 z-30">
          <div className="flex h-16 items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
            <div className="flex min-w-0 items-center gap-3">
              <button
                type="button"
                onClick={() => setMobileOpen(true)}
                aria-label="Open navigation menu"
                className="inline-flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-xl border border-[#A8B8BE]/20 bg-[#1B2B34] text-[#E5EEF0] transition hover:border-[#62BBD0]/50 lg:hidden"
              >
                <Menu className="h-5 w-5" aria-hidden="true" />
              </button>

              <Link to="/" className="lg:hidden">
                <TerraQuantLogo size={30} />
              </Link>

              {/* Quick Search */}
              <div ref={searchRef} className="relative hidden w-64 sm:block md:w-80">
                <label htmlFor="global-search" className="sr-only">
                  Search platform modules
                </label>
                <Search
                  className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#A8B8BE]"
                  aria-hidden="true"
                />
                <input
                  id="global-search"
                  type="search"
                  value={searchQuery}
                  onFocus={() => setSearchOpen(true)}
                  onChange={(e) => {
                    setSearchQuery(e.target.value);
                    setSearchOpen(true);
                  }}
                  placeholder="Search modules (water, soil, map, reports...)"
                  className="w-full rounded-xl border border-[#A8B8BE]/20 bg-[#1B2B34] py-2 pl-9 pr-3 text-xs text-[#E5EEF0] placeholder:text-[#A8B8BE]/65 transition focus:border-[#62BBD0] focus:outline-none"
                />
                {searchOpen && (
                  <div className="absolute left-0 right-0 top-full z-40 mt-2 overflow-hidden rounded-xl border border-[#A8B8BE]/20 bg-[#1B2B34] shadow-2xl">
                    {searchResults.length > 0 ? (
                      <ul className="divide-y divide-[#A8B8BE]/10">
                        {searchResults.map(({ label, to, icon: Icon }) => (
                          <li key={to}>
                            <button
                              type="button"
                              onClick={() => handleSelectSearch(to)}
                              className="flex w-full cursor-pointer items-center gap-2.5 px-3.5 py-2.5 text-left text-xs font-medium text-[#E5EEF0] transition hover:bg-[#223740] hover:text-[#62BBD0]"
                            >
                              <Icon className="h-3.5 w-3.5 text-[#159F91]" aria-hidden="true" />
                              <span>{label}</span>
                            </button>
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <p className="px-3.5 py-3 text-xs text-[#A8B8BE]">
                        No modules matched &ldquo;{searchQuery}&rdquo;.
                      </p>
                    )}
                  </div>
                )}
              </div>
            </div>

            <div className="flex items-center gap-2 sm:gap-3">
              <Badge tone="teal" className="hidden md:inline-flex">
                Predict Pollution. Prevent Destruction.
              </Badge>

              {/* Notifications */}
              <div ref={notifRef} className="relative">
                <button
                  type="button"
                  onClick={() => {
                    setNotifOpen((v) => !v);
                    setProfileOpen(false);
                  }}
                  aria-label="Open notifications"
                  className="relative inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl border border-[#A8B8BE]/20 bg-[#1B2B34] text-[#A8B8BE] transition hover:border-[#62BBD0]/50 hover:text-[#E5EEF0]"
                >
                  <Bell className="h-4 w-4" aria-hidden="true" />
                  <span
                    className="absolute right-2 top-2 h-2 w-2 rounded-full bg-[#159F91]"
                    aria-hidden="true"
                  />
                </button>

                {notifOpen && (
                  <div className="absolute right-0 top-full z-40 mt-2 w-80 max-w-[calc(100vw-2rem)] rounded-2xl border border-[#A8B8BE]/20 bg-[#1B2B34] p-3 shadow-2xl">
                    <div className="mb-2 flex items-center justify-between px-1">
                      <p className="text-xs font-semibold text-[#E5EEF0]">
                        Workspace Activity
                      </p>
                      <Badge tone="slate">{activityLog.length}</Badge>
                    </div>
                    <ul className="max-h-72 space-y-2 overflow-y-auto">
                      {activityLog.slice(0, 5).map((item) => (
                        <li
                          key={item.id}
                          className="rounded-xl border border-[#A8B8BE]/12 bg-[#223740] p-2.5 text-xs"
                        >
                          <p className="font-medium text-[#E5EEF0]">{item.title}</p>
                          <p className="mt-0.5 text-[11px] text-[#A8B8BE]">
                            {item.detail}
                          </p>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>

              {/* User Profile */}
              <div ref={profileRef} className="relative">
                <button
                  type="button"
                  onClick={() => {
                    setProfileOpen((v) => !v);
                    setNotifOpen(false);
                  }}
                  aria-label="Open account menu"
                  className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-[#A8B8BE]/20 bg-[#1B2B34] px-2.5 py-1.5 text-left transition hover:border-[#62BBD0]/50"
                >
                  <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#223740] text-[#62BBD0] ring-1 ring-[#62BBD0]/25">
                    <User className="h-3.5 w-3.5" aria-hidden="true" />
                  </span>
                  <span className="hidden text-xs sm:block">
                    <span className="block font-semibold text-[#E5EEF0]">
                      {isAuthenticated ? user.name : 'Account'}
                    </span>
                    <span className="block text-[10px] text-[#A8B8BE]">
                      {isAuthenticated ? 'Signed in' : 'Sign in'}
                    </span>
                  </span>
                </button>

                {profileOpen && (
                  <div className="absolute right-0 top-full z-40 mt-2 w-60 rounded-2xl border border-[#A8B8BE]/20 bg-[#1B2B34] p-2 shadow-2xl">
                    <div className="border-b border-[#A8B8BE]/12 px-3 py-2.5">
                      <p className="text-xs font-semibold text-[#E5EEF0]">
                        {isAuthenticated ? user.name : 'Not signed in'}
                      </p>
                      <p className="truncate text-[11px] text-[#A8B8BE]">
                        {isAuthenticated
                          ? user.email
                          : 'Sign in with your account'}
                      </p>
                    </div>
                    <div className="mt-1 space-y-1">
                      <Link
                        to="/settings"
                        onClick={() => setProfileOpen(false)}
                        className="flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-medium text-[#A8B8BE] hover:bg-[#223740] hover:text-[#E5EEF0]"
                      >
                        <Settings className="h-3.5 w-3.5" aria-hidden="true" />
                        Settings
                      </Link>
                      {isAuthenticated ? (
                        <button
                          type="button"
                          onClick={() => {
                            signOut();
                            setProfileOpen(false);
                            navigate('/login');
                          }}
                          className="flex w-full cursor-pointer items-center gap-2 rounded-xl px-3 py-2 text-xs font-medium text-[#E6A3A3] hover:bg-[#C45D5D]/14"
                        >
                          <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                          Sign Out
                        </button>
                      ) : (
                        <Link
                          to="/login"
                          onClick={() => setProfileOpen(false)}
                          className="flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-semibold text-[#62BBD0] hover:bg-[#223740]"
                        >
                          <LogIn className="h-3.5 w-3.5" aria-hidden="true" />
                          Sign In
                        </Link>
                      )}
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </header>

        <main className="mx-auto w-full max-w-[1440px] flex-1 px-4 py-6 sm:px-6 lg:px-8">
          <div className="tq-fade-up">
            <Outlet />
          </div>
        </main>

        <footer className="tq-no-print border-t border-[#A8B8BE]/12 bg-[#15232C] px-4 py-4 sm:px-6 lg:px-8">
          <div className="mx-auto flex w-full max-w-[1440px] flex-col gap-1.5 text-[11px] text-[#A8B8BE] sm:flex-row sm:items-center sm:justify-between">
            <span className="font-medium text-[#E5EEF0]/85">
              TERRAQUANT AI – AI-Powered Global Environmental Pollution Intelligence &amp; Prediction System
            </span>
            <span>Predict Pollution. Prevent Destruction.</span>
          </div>
        </footer>
      </div>
    </div>
  );
}
