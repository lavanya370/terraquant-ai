import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import {
  fetchDistricts,
  fetchTalukAnalysis,
  fetchTaluks,
  formatApiError,
} from '../services/api.js';

const LocationContext = createContext(null);
const STORAGE_KEY = 'terraquant_selected_taluk_id';
const DEFAULT_TALUK_ID = 'tn-che-tiruvottiyur';

export function LocationProvider({ children }) {
  const [selectedTalukId, setSelectedTalukId] = useState(() => {
    try {
      return window.localStorage.getItem(STORAGE_KEY) || DEFAULT_TALUK_ID;
    } catch {
      return DEFAULT_TALUK_ID;
    }
  });

  const [districts, setDistricts] = useState([]);
  const [allTaluks, setAllTaluks] = useState([]);
  const [locationsLoading, setLocationsLoading] = useState(true);
  const [locationsError, setLocationsError] = useState('');

  const [analysis, setAnalysis] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadLocations = useCallback(async () => {
    setLocationsLoading(true);
    setLocationsError('');
    try {
      const [distRes, talukRes] = await Promise.all([
        fetchDistricts('TN'),
        fetchTaluks(),
      ]);
      setDistricts(distRes.districts || []);
      setAllTaluks(talukRes.taluks || []);
    } catch (err) {
      setDistricts([]);
      setAllTaluks([]);
      setLocationsError(
        formatApiError(
          err,
          'Unable to load Tamil Nadu districts and Taluks from the backend server.',
        ),
      );
    } finally {
      setLocationsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadLocations();
  }, [loadLocations]);

  const loadAnalysis = useCallback(async (talukId) => {
    if (!talukId) return;
    setLoading(true);
    setError('');
    try {
      const data = await fetchTalukAnalysis(talukId);
      setAnalysis(data);
    } catch (err) {
      setAnalysis(null);
      setError(
        formatApiError(
          err,
          'Unable to load Taluk pollution analysis from the backend server.',
        ),
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAnalysis(selectedTalukId);
  }, [selectedTalukId, loadAnalysis]);

  const selectTaluk = useCallback((talukId) => {
    setSelectedTalukId(talukId);
    try {
      window.localStorage.setItem(STORAGE_KEY, talukId);
    } catch {
      // Ignore storage errors
    }
  }, []);

  const refreshAnalysis = useCallback(() => {
    loadAnalysis(selectedTalukId);
  }, [loadAnalysis, selectedTalukId]);

  const refreshAll = useCallback(() => {
    loadLocations();
    loadAnalysis(selectedTalukId);
  }, [loadLocations, loadAnalysis, selectedTalukId]);

  const selectedTaluk = useMemo(() => {
    if (analysis?.location) return analysis.location;
    return allTaluks.find((t) => t.id === selectedTalukId) || null;
  }, [analysis, allTaluks, selectedTalukId]);

  const value = useMemo(
    () => ({
      selectedTalukId,
      selectedTaluk,
      districts,
      allTaluks,
      locationsLoading,
      locationsError,
      analysis,
      loading,
      error,
      selectTaluk,
      refreshAnalysis,
      refreshAll,
      refreshLocations: loadLocations,
    }),
    [
      selectedTalukId,
      selectedTaluk,
      districts,
      allTaluks,
      locationsLoading,
      locationsError,
      analysis,
      loading,
      error,
      selectTaluk,
      refreshAnalysis,
      refreshAll,
      loadLocations,
    ],
  );

  return (
    <LocationContext.Provider value={value}>
      {children}
    </LocationContext.Provider>
  );
}

export function useLocationContext() {
  const ctx = useContext(LocationContext);
  if (!ctx) {
    throw new Error('useLocationContext must be used inside LocationProvider');
  }
  return ctx;
}
