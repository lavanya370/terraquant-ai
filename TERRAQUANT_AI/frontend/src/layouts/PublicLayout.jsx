import { Link, Outlet, useLocation } from 'react-router-dom';
import { LogIn } from 'lucide-react';
import TerraQuantLogo from '../assets/TerraQuantLogo.jsx';

export default function PublicLayout() {
  const { pathname } = useLocation();
  const isLoginPage = pathname === '/login';

  return (
    <div className="flex min-h-screen flex-col bg-[#111B23] text-[#E5EEF0]">
      <header className="tq-header-glass sticky top-0 z-30">
        <div className="mx-auto flex h-16 w-full max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          <Link to="/" className="rounded-lg focus-visible:outline-2 focus-visible:outline-[#62BBD0]">
            <TerraQuantLogo size={34} showText />
          </Link>

          {!isLoginPage && (
            <nav aria-label="Public navigation" className="hidden items-center gap-6 text-sm font-medium text-[#A8B8BE] md:flex">
              <Link to="/water-analysis" className="transition hover:text-[#62BBD0]">
                Water Analysis
              </Link>
              <Link to="/soil-analysis" className="transition hover:text-[#62BBD0]">
                Soil Analysis
              </Link>
              <Link to="/map" className="transition hover:text-[#62BBD0]">
                Global Map
              </Link>
              <Link to="/prediction" className="transition hover:text-[#62BBD0]">
                AI Prediction
              </Link>
            </nav>
          )}

          <div className="flex items-center gap-2.5">
            {isLoginPage ? (
              <Link
                to="/"
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#A8B8BE]/25 bg-[#1B2B34] px-3.5 py-2 text-xs font-medium text-[#E5EEF0] transition hover:border-[#62BBD0]/60 hover:bg-[#223740]"
              >
                Overview
              </Link>
            ) : (
              <Link
                to="/login"
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#159F91] px-3.5 py-2 text-xs font-semibold text-[#E5EEF0] transition hover:bg-[#128B7F]"
              >
                <LogIn className="h-3.5 w-3.5" aria-hidden="true" />
                Sign In
              </Link>
            )}
          </div>
        </div>
      </header>

      <main className="flex-1">
        <Outlet />
      </main>

      <footer className="border-t border-[#A8B8BE]/12 bg-[#15232C]">
        <div className="mx-auto flex w-full max-w-7xl flex-col gap-2 px-4 py-6 text-xs text-[#A8B8BE] sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
          <span className="font-medium text-[#E5EEF0]/85">
            TERRAQUANT AI – AI-Powered Global Environmental Pollution Intelligence &amp; Prediction System
          </span>
          <span>Predict Pollution. Prevent Destruction.</span>
        </div>
      </footer>
    </div>
  );
}
