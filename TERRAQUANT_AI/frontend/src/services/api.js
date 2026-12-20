import axios from 'axios';

const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL || '';

export const apiClient = axios.create({
  baseURL: API_BASE_URL,
  timeout: 20000,
  withCredentials: true,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Single idempotent retry for transient GET blips (e.g., uvicorn --reload restart).
// Never retries POST/auth requests and never hides persistent errors.
apiClient.interceptors.response.use(
  (response) => response,
  async (error) => {
    const config = error?.config;
    const status = error?.response?.status;
    const isIdempotentGet = (config?.method || '').toLowerCase() === 'get';
    const isTransient = !error?.response || status === 502 || status === 503 || status === 504;
    if (config && isIdempotentGet && isTransient && !config._tqRetried) {
      config._tqRetried = true;
      await new Promise((resolve) => setTimeout(resolve, 650));
      return apiClient.request(config);
    }
    return Promise.reject(error);
  },
);

export async function getHealthStatus() {
  const response = await apiClient.get('/api/health');
  return response.data;
}

export async function fetchStates() {
  const response = await apiClient.get('/api/locations/states');
  return response.data;
}

export async function fetchDistricts(stateCode = 'TN') {
  const response = await apiClient.get('/api/locations/districts', {
    params: { state_code: stateCode },
  });
  return response.data;
}

export async function fetchTaluks(districtCode) {
  const response = await apiClient.get('/api/locations/taluks', {
    params: districtCode ? { district_code: districtCode } : {},
  });
  return response.data;
}

export async function searchTaluksApi(query) {
  const response = await apiClient.get('/api/locations/search', {
    params: { q: query },
  });
  return response.data;
}

export async function resolveCoordinatesApi(lat, lon) {
  const response = await apiClient.get('/api/locations/resolve', {
    params: { lat, lon },
  });
  return response.data;
}

export async function fetchTalukAnalysis(talukId) {
  const response = await apiClient.get(`/api/analysis/taluk/${encodeURIComponent(talukId)}`);
  return response.data;
}

export async function fetchTalukTrends(talukId) {
  const response = await apiClient.get(`/api/analysis/trends/${encodeURIComponent(talukId)}`);
  return response.data;
}

export async function fetchMapPoints() {
  const response = await apiClient.get('/api/map/points');
  return response.data;
}

export async function fetchStandards() {
  const response = await apiClient.get('/api/standards');
  return response.data;
}

export async function fetchSystemStatus() {
  const response = await apiClient.get('/api/system/status');
  return response.data;
}

export async function fetchMlStatus() {
  const response = await apiClient.get('/api/ml/status');
  return response.data;
}

export async function predictGroundwaterTds(payload) {
  const response = await apiClient.post('/api/ml/predict', payload);
  return response.data;
}

export async function fetchVerifiedWater({ district, taluk, limit = 25 } = {}) {
  const response = await apiClient.get('/api/datasets/verified/water', {
    params: { district, taluk, limit },
  });
  return response.data;
}

export async function fetchAuthConfig() {
  const response = await apiClient.get('/api/auth/config');
  return response.data;
}

export async function fetchAuthMe() {
  const response = await apiClient.get('/api/auth/me');
  return response.data;
}

export async function logoutSession() {
  const response = await apiClient.post('/api/auth/logout');
  return response.data;
}

export async function loginWithEmail(email, password) {
  const response = await apiClient.post('/api/auth/login', { email, password });
  return response.data;
}

export async function registerWithEmail(name, email, password) {
  const response = await apiClient.post('/api/auth/register', { name, email, password });
  return response.data;
}

export async function createOAuthState(provider, redirectUri) {
  const response = await apiClient.post('/api/auth/oauth/state', {
    provider,
    redirect_uri: redirectUri,
  });
  return response.data;
}

export async function exchangeOAuthCode(provider, code, redirectUri, state) {
  const response = await apiClient.post(`/api/auth/oauth/${encodeURIComponent(provider)}`, {
    code,
    redirect_uri: redirectUri,
    state,
  });
  return response.data;
}

export async function fetchBoundaryGeoJson(level = 'districts') {
  const response = await apiClient.get(`/api/map/boundaries/${encodeURIComponent(level)}`);
  return response.data;
}

export async function fetchAirMlStatus() {
  const response = await apiClient.get('/api/ml/air/status');
  return response.data;
}

export async function predictAirPm25(payload) {
  const response = await apiClient.post('/api/ml/air/predict', payload);
  return response.data;
}

export async function fetchSystemActivity() {
  const response = await apiClient.get('/api/system/activity');
  return response.data;
}

export function formatApiError(err, fallback = 'Unable to reach the FastAPI backend server.') {
  const status = err?.response?.status;
  if (status === 502 || status === 503 || status === 504) {
    return `Backend API unreachable (HTTP ${status}). Verify FastAPI is running on http://127.0.0.1:8000.`;
  }
  if (err?.code === 'ECONNABORTED') {
    return 'Request timed out while contacting the backend API.';
  }
  return err?.response?.data?.detail || err?.message || fallback;
}
