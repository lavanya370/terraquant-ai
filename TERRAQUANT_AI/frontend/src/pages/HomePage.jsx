import { Link } from 'react-router-dom';
import {
  ArrowRight,
  CheckCircle2,
  Clock,
  Droplets,
  Globe2,
  Layers,
  Wind,
} from 'lucide-react';
import { Badge, Card } from '../components/ui/index.jsx';

const CURRENT_FEATURES = [
  'Tamil Nadu administrative selector (all 38 districts, 84 reference Taluks)',
  'Browser geolocation nearest-Taluk matching with manual confirmation fallback',
  'Water (BIS IS 10500:2012), Soil (CCME), and Air (CPCB NAQI) assessment engine',
  'Interactive Leaflet GIS map with separate Water, Soil, and Air sample layers',
  'Pollutant-matched reduction recommendations and CSV/PDF Taluk reports',
  'Explicit "Insufficient Verified Data" reporting for missing locations',
];

const PLANNED_FEATURES = [
  'Verified real-world CGWB groundwater, CPCB water/air, and government soil datasets',
  'Complete Tamil Nadu Taluk list (~310+) and official GeoJSON polygon boundaries',
  'PostgreSQL + PostGIS database migration for spatial ST_Contains lookup',
  'Trained and validated Random Forest & XGBoost risk prediction models',
  'Live Google OAuth, Microsoft OAuth, and backend email authentication',
];

export default function HomePage() {
  return (
    <div className="tq-fade-up">
      {/* Hero */}
      <section className="tq-hero-topo border-b border-[#A8B8BE]/12">
        <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 sm:py-20 lg:px-8">
          <div className="space-y-6">
            <div className="max-w-3xl space-y-4">
              <div className="flex flex-wrap items-center gap-2">
                <Badge tone="teal">Tamil Nadu · Initial Implementation</Badge>
                <Badge tone="cyan">Taluk-Level Environmental Intelligence</Badge>
              </div>
              <h1 className="text-4xl font-extrabold tracking-tight text-[#E5EEF0] sm:text-5xl lg:text-6xl">
                TERRAQUANT <span className="text-[#62BBD0]">AI</span>
              </h1>
              <p className="text-lg font-medium text-[#CBD8DC] sm:text-xl">
                AI-Powered Global Environmental Pollution Intelligence &amp;
                Prediction System
              </p>
              <p className="text-sm font-semibold uppercase tracking-[0.18em] text-[#159F91]">
                Predict Pollution. Prevent Destruction.
              </p>
              <p className="text-sm leading-relaxed text-[#A8B8BE] sm:text-base">
                Understand water, soil, and air pollution conditions at the
                Taluk level using documented scientific standards. Real
                environmental measurements, calculated indices, planned AI
                predictions, and sample testing records are always kept strictly
                separated.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Link
                to="/login"
                state={{ from: '/dashboard' }}
                className="inline-flex items-center gap-2 rounded-xl bg-[#159F91] px-5 py-3 text-sm font-semibold text-[#E5EEF0] transition hover:bg-[#128B7F]"
              >
                Open Dashboard
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
              <Link
                to="/map"
                className="inline-flex items-center gap-2 rounded-xl border border-[#A8B8BE]/25 bg-[#1B2B34] px-5 py-3 text-sm font-medium text-[#E5EEF0] transition hover:border-[#62BBD0]/60 hover:bg-[#223740]"
              >
                <Globe2 className="h-4 w-4 text-[#62BBD0]" aria-hidden="true" />
                Explore Pollution Map
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Three Modules */}
      <section className="tq-topo-canvas border-b border-[#A8B8BE]/12">
        <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
          <div className="grid gap-5 md:grid-cols-3">
            <Card className="tq-card-hover flex flex-col justify-between gap-4">
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <Droplets className="h-5 w-5 text-[#62BBD0]" aria-hidden="true" />
                  <Badge tone="cyan">Primary</Badge>
                </div>
                <h2 className="text-base font-semibold text-[#E5EEF0]">
                  Water Pollution Analysis
                </h2>
                <p className="text-xs leading-relaxed text-[#A8B8BE]">
                  pH, TDS, Lead, Arsenic, Cadmium, Mercury, and Chromium checked
                  against BIS IS 10500:2012 drinking water limits.
                </p>
              </div>
              <Link
                to="/water-analysis"
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#62BBD0]"
              >
                Open Water Analysis <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </Card>

            <Card className="tq-card-hover flex flex-col justify-between gap-4">
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <Layers className="h-5 w-5 text-[#159F91]" aria-hidden="true" />
                  <Badge tone="teal">Primary</Badge>
                </div>
                <h2 className="text-base font-semibold text-[#E5EEF0]">
                  Soil Pollution Analysis
                </h2>
                <p className="text-xs leading-relaxed text-[#A8B8BE]">
                  Heavy metals evaluated against CCME soil-specific guidelines
                  (never applying water standards to soil).
                </p>
              </div>
              <Link
                to="/soil-analysis"
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#8ED6CE]"
              >
                Open Soil Analysis <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </Card>

            <Card className="tq-card-hover flex flex-col justify-between gap-4">
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <Wind className="h-5 w-5 text-[#CBD8DC]" aria-hidden="true" />
                  <Badge tone="slate">Additional</Badge>
                </div>
                <h2 className="text-base font-semibold text-[#E5EEF0]">
                  Air Pollution Analysis
                </h2>
                <p className="text-xs leading-relaxed text-[#A8B8BE]">
                  PM2.5, PM10, NO₂, SO₂, CO, and O₃ evaluated using official
                  CPCB National Air Quality Index (NAQI) breakpoints.
                </p>
              </div>
              <Link
                to="/air-analysis"
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#62BBD0]"
              >
                Open Air Analysis <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </Card>
          </div>
        </div>
      </section>

      {/* Honest Functional vs Planned Features */}
      <section className="bg-[#15232C]">
        <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
          <div className="mb-8 max-w-2xl space-y-1.5">
            <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#62BBD0]">
              Implementation Transparency
            </p>
            <h2 className="text-2xl font-bold tracking-tight text-[#E5EEF0]">
              Current Features vs. Planned Roadmap
            </h2>
          </div>

          <div className="grid gap-6 md:grid-cols-2">
            <Card className="space-y-4">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="h-5 w-5 text-[#2D9C7D]" aria-hidden="true" />
                <h3 className="text-base font-semibold text-[#E5EEF0]">
                  Currently Functional
                </h3>
              </div>
              <ul className="space-y-2.5 text-xs text-[#CBD8DC]">
                {CURRENT_FEATURES.map((item) => (
                  <li key={item} className="flex items-start gap-2.5">
                    <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[#2D9C7D]" aria-hidden="true" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </Card>

            <Card className="space-y-4">
              <div className="flex items-center gap-2">
                <Clock className="h-5 w-5 text-[#C9923B]" aria-hidden="true" />
                <h3 className="text-base font-semibold text-[#E5EEF0]">
                  Planned / Pending Integration
                </h3>
              </div>
              <ul className="space-y-2.5 text-xs text-[#CBD8DC]">
                {PLANNED_FEATURES.map((item) => (
                  <li key={item} className="flex items-start gap-2.5">
                    <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[#C9923B]" aria-hidden="true" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </Card>
          </div>
        </div>
      </section>
    </div>
  );
}
