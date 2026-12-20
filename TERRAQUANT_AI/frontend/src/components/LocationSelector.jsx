import { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Loader2,
  LocateFixed,
  MapPin,
  RefreshCw,
  Search,
} from 'lucide-react';
import { formatApiError, resolveCoordinatesApi } from '../services/api.js';
import { useLocationContext } from '../hooks/useLocation.jsx';
import { Badge, Button, Card } from './ui/index.jsx';

export default function LocationSelector({ compact = false, onSelected }) {
  const {
    districts,
    allTaluks,
    locationsLoading,
    locationsError,
    refreshLocations,
    selectedTaluk,
    selectedTalukId,
    selectTaluk,
  } = useLocationContext();

  const [districtCode, setDistrictCode] = useState(
    selectedTaluk?.districtCode || 'TN-CHE',
  );
  const [searchQuery, setSearchQuery] = useState('');
  const [showDropdown, setShowDropdown] = useState(false);

  const [geoLoading, setGeoLoading] = useState(false);
  const [geoResult, setGeoResult] = useState(null);
  const [geoError, setGeoError] = useState('');

  useEffect(() => {
    if (selectedTaluk?.districtCode) {
      setDistrictCode(selectedTaluk.districtCode);
    }
  }, [selectedTaluk?.districtCode]);

  const districtTaluks = useMemo(() => {
    return allTaluks.filter((t) => t.districtCode === districtCode);
  }, [allTaluks, districtCode]);

  const searchMatches = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return [];
    return allTaluks
      .filter(
        (t) =>
          t.taluk.toLowerCase().includes(q) ||
          t.district.toLowerCase().includes(q),
      )
      .slice(0, 10);
  }, [allTaluks, searchQuery]);

  const handleChoose = (talukId) => {
    selectTaluk(talukId);
    setSearchQuery('');
    setShowDropdown(false);
    setGeoResult(null);
    setGeoError('');
    onSelected?.(talukId);
  };

  const handleDistrictChange = (nextCode) => {
    setDistrictCode(nextCode);
    const first = allTaluks.find((t) => t.districtCode === nextCode);
    if (first) handleChoose(first.id);
  };

  const handleUseCurrentLocation = () => {
    setGeoError('');
    setGeoResult(null);

    if (!navigator.geolocation) {
      setGeoError(
        'Browser geolocation is not supported on this device. Please select State → District → Taluk manually.',
      );
      return;
    }

    setGeoLoading(true);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        try {
          const { latitude, longitude } = pos.coords;
          const resolved = await resolveCoordinatesApi(latitude, longitude);
          setGeoResult(resolved);
          if (!resolved.identified) {
            setGeoError(resolved.note);
          }
        } catch (err) {
          setGeoError(
            formatApiError(
              err,
              'Could not resolve coordinates against the backend server. Please choose a Taluk manually.',
            ),
          );
        } finally {
          setGeoLoading(false);
        }
      },
      (err) => {
        setGeoLoading(false);
        if (err.code === err.PERMISSION_DENIED) {
          setGeoError(
            'Location permission was denied. Select your Tamil Nadu District and Taluk manually below.',
          );
        } else if (err.code === err.POSITION_UNAVAILABLE) {
          setGeoError(
            'Your position is currently unavailable. Please select your Taluk manually.',
          );
        } else {
          setGeoError(
            'Location request timed out. Please select your Taluk manually.',
          );
        }
      },
      { enableHighAccuracy: false, timeout: 10000 },
    );
  };

  return (
    <Card className={compact ? 'space-y-4 p-4 sm:p-5' : 'space-y-5'}>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <MapPin className="h-4 w-4 text-[#159F91]" aria-hidden="true" />
            <h2 className="text-sm font-semibold uppercase tracking-[0.12em] text-[#62BBD0]">
              Check Your Area
            </h2>
            <Badge tone="teal">Tamil Nadu · Initial Phase</Badge>
          </div>
          <p className="mt-1 text-xs text-[#A8B8BE]">
            {selectedTaluk ? (
              <>
                Active:{' '}
                <strong className="text-[#E5EEF0]">
                  {selectedTaluk.taluk} Taluk
                </strong>
                , {selectedTaluk.district} District, {selectedTaluk.state}
              </>
            ) : locationsLoading ? (
              'Loading Tamil Nadu districts and Taluks...'
            ) : (
              'Select State → District → Taluk or use your current location.'
            )}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {locationsError && (
            <Button variant="secondary" size="sm" onClick={refreshLocations}>
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
              Retry Locations
            </Button>
          )}
          <Button
            variant="secondary"
            size="sm"
            onClick={handleUseCurrentLocation}
            disabled={geoLoading}
          >
            {geoLoading ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin text-[#62BBD0]" aria-hidden="true" />
            ) : (
              <LocateFixed className="h-3.5 w-3.5 text-[#62BBD0]" aria-hidden="true" />
            )}
            Use My Current Location
          </Button>
        </div>
      </div>

      {/* Location Fetch Error */}
      {locationsError && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-xl border border-[#C45D5D]/40 bg-[#C45D5D]/12 px-3.5 py-2.5 text-xs text-[#E6A3A3]"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#C45D5D]" aria-hidden="true" />
          <span>{locationsError}</span>
        </div>
      )}

      {/* GPS Confirmation */}
      {geoResult?.identified && geoResult.taluk && (
        <div
          role="status"
          className="flex flex-col gap-3 rounded-xl border border-[#159F91]/40 bg-[#159F91]/12 p-3.5 text-xs sm:flex-row sm:items-center sm:justify-between"
        >
          <div className="flex items-start gap-2 text-[#E5EEF0]">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#159F91]" aria-hidden="true" />
            <div>
              <p className="font-semibold">
                Polygon-Verified Match: {geoResult.polygonTaluk || geoResult.taluk.taluk} Taluk,{' '}
                {geoResult.polygonDistrict || geoResult.taluk.district} District
              </p>
              <p className="mt-0.5 text-[11px] text-[#A8B8BE]">
                Matched via ray-casting containment against Tamil Nadu administrative polygons. GPS locates your position only — confirm or adjust manually.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Button variant="ghost" size="sm" onClick={() => setGeoResult(null)}>
              Change
            </Button>
            <Button
              variant="primary"
              size="sm"
              onClick={() => handleChoose(geoResult.taluk.id)}
            >
              Confirm Taluk
            </Button>
          </div>
        </div>
      )}

      {geoError && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-xl border border-[#C9923B]/35 bg-[#C9923B]/10 px-3.5 py-2.5 text-xs text-[#E8CA94]"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#C9923B]" aria-hidden="true" />
          <span>{geoError}</span>
        </div>
      )}

      {/* State -> District -> Taluk + Search */}
      <div className="grid gap-3 md:grid-cols-12">
        <label className="space-y-1 text-xs md:col-span-2">
          <span className="font-medium text-[#A8B8BE]">State</span>
          <select
            value="TN"
            disabled
            className="w-full rounded-xl border border-[#A8B8BE]/20 bg-[#15232C] px-3 py-2 text-xs text-[#E5EEF0] opacity-90"
          >
            <option value="TN">Tamil Nadu</option>
          </select>
        </label>

        <label className="space-y-1 text-xs md:col-span-3">
          <span className="font-medium text-[#A8B8BE]">
            District {districts.length ? `(${districts.length})` : ''}
          </span>
          <select
            value={districtCode}
            disabled={locationsLoading || districts.length === 0}
            onChange={(e) => handleDistrictChange(e.target.value)}
            className="w-full rounded-xl border border-[#A8B8BE]/25 bg-[#15232C] px-3 py-2 text-xs text-[#E5EEF0] focus:border-[#62BBD0] focus:outline-none disabled:opacity-60"
          >
            {locationsLoading ? (
              <option>Loading districts...</option>
            ) : districts.length === 0 ? (
              <option>No districts loaded</option>
            ) : (
              districts.map((d) => (
                <option key={d.code} value={d.code}>
                  {d.name}
                </option>
              ))
            )}
          </select>
        </label>

        <label className="space-y-1 text-xs md:col-span-3">
          <span className="font-medium text-[#A8B8BE]">
            Taluk {districtTaluks.length ? `(${districtTaluks.length})` : ''}
          </span>
          <select
            value={selectedTalukId}
            disabled={locationsLoading || districtTaluks.length === 0}
            onChange={(e) => handleChoose(e.target.value)}
            className="w-full rounded-xl border border-[#A8B8BE]/25 bg-[#15232C] px-3 py-2 text-xs text-[#E5EEF0] focus:border-[#62BBD0] focus:outline-none disabled:opacity-60"
          >
            {locationsLoading ? (
              <option>Loading Taluks...</option>
            ) : districtTaluks.length === 0 ? (
              <option>No Taluks loaded</option>
            ) : (
              districtTaluks.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.taluk}
                </option>
              ))
            )}
          </select>
        </label>

        <div className="relative space-y-1 text-xs md:col-span-4">
          <label htmlFor="taluk-quick-search" className="block font-medium text-[#A8B8BE]">
            Search Taluk by Name
          </label>
          <div className="relative">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#A8B8BE]"
              aria-hidden="true"
            />
            <input
              id="taluk-quick-search"
              type="search"
              value={searchQuery}
              disabled={allTaluks.length === 0}
              onFocus={() => setShowDropdown(true)}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setShowDropdown(true);
              }}
              placeholder={
                locationsLoading
                  ? 'Loading index...'
                  : 'e.g. Tiruvottiyur, Walajah, Pollachi...'
              }
              className="w-full rounded-xl border border-[#A8B8BE]/25 bg-[#15232C] py-2 pl-8 pr-3 text-xs text-[#E5EEF0] placeholder:text-[#A8B8BE]/55 focus:border-[#62BBD0] focus:outline-none disabled:opacity-60"
            />
          </div>
          {showDropdown && searchQuery.trim().length > 0 && (
            <div className="absolute left-0 right-0 top-full z-40 mt-1.5 max-h-56 overflow-y-auto rounded-xl border border-[#A8B8BE]/25 bg-[#15232C] shadow-2xl">
              {searchMatches.length > 0 ? (
                <ul className="divide-y divide-[#A8B8BE]/10">
                  {searchMatches.map((t) => (
                    <li key={t.id}>
                      <button
                        type="button"
                        onClick={() => handleChoose(t.id)}
                        className="flex w-full cursor-pointer items-center justify-between px-3 py-2 text-left text-xs text-[#E5EEF0] hover:bg-[#223740]"
                      >
                        <span className="font-medium">{t.taluk}</span>
                        <span className="text-[11px] text-[#A8B8BE]">{t.district}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="px-3 py-2.5 text-xs text-[#A8B8BE]">
                  No indexed Taluks matched &ldquo;{searchQuery}&rdquo;.
                </p>
              )}
            </div>
          )}
        </div>
      </div>
    </Card>
  );
}
