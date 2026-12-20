/**
 * OAuth 2.0 Authorization Code flow helpers for TERRAQUANT AI.
 *
 * CSRF protection uses BOTH:
 *   1. Backend HMAC-SHA256 signed state token (`POST /api/auth/oauth/state`)
 *      verified strictly on token exchange (`POST /api/auth/oauth/{provider}`).
 *   2. Same-origin localStorage pending-state record with 10-minute TTL
 *      (never deleted prematurely on React StrictMode double-mounts).
 *
 * Uses `window.location.origin + '/login'` so popup, opener, localStorage,
 * postMessage, and HttpOnly session cookie always share the exact same origin.
 * Client secrets NEVER leave the backend.
 */

import { createOAuthState, formatApiError } from './api.js';

const ENV_GOOGLE_CLIENT_ID = import.meta.env.VITE_GOOGLE_OAUTH_CLIENT_ID?.trim() || '';
const ENV_MICROSOFT_CLIENT_ID = import.meta.env.VITE_MICROSOFT_OAUTH_CLIENT_ID?.trim() || '';
const ENV_MICROSOFT_TENANT_ID =
  import.meta.env.VITE_MICROSOFT_OAUTH_TENANT_ID?.trim() || 'common';

export const DEFAULT_OAUTH_REDIRECT_URI =
  typeof window !== 'undefined'
    ? `${window.location.origin}/login`
    : import.meta.env.VITE_OAUTH_REDIRECT_URI?.trim() || 'http://localhost:5173/login';

const OAUTH_PENDING_KEY = 'terraquant_oauth_pending';
const STATE_TTL_MS = 10 * 60 * 1000;

export const authProviderStatus = {
  google: { id: 'google', label: 'Google', configured: Boolean(ENV_GOOGLE_CLIENT_ID) },
  microsoft: { id: 'microsoft', label: 'Microsoft', configured: Boolean(ENV_MICROSOFT_CLIENT_ID) },
  email: { id: 'email', label: 'Email', configured: false },
};

export function getActiveRedirectUri() {
  if (typeof window !== 'undefined') {
    return `${window.location.origin}/login`;
  }
  return DEFAULT_OAUTH_REDIRECT_URI;
}

export function buildOAuthAuthorizationUrl(provider, stateToken, redirectUri, clientId, runtimeConfig = null) {
  if (provider === 'google') {
    const resolvedId = clientId || runtimeConfig?.google?.clientId || ENV_GOOGLE_CLIENT_ID;
    if (!resolvedId) return null;
    const params = new URLSearchParams({
      client_id: resolvedId,
      redirect_uri: redirectUri,
      response_type: 'code',
      scope: 'openid email profile',
      access_type: 'offline',
      prompt: 'select_account',
      state: stateToken,
    });
    return `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`;
  }

  if (provider === 'microsoft') {
    const resolvedId = clientId || runtimeConfig?.microsoft?.clientId || ENV_MICROSOFT_CLIENT_ID;
    const tenantId = runtimeConfig?.microsoft?.tenantId || ENV_MICROSOFT_TENANT_ID;
    if (!resolvedId) return null;
    const params = new URLSearchParams({
      client_id: resolvedId,
      redirect_uri: redirectUri,
      response_type: 'code',
      scope: 'openid email profile User.Read',
      response_mode: 'query',
      prompt: 'select_account',
      state: stateToken,
    });
    return `https://login.microsoftonline.com/${encodeURIComponent(tenantId)}/oauth2/v2.0/authorize?${params.toString()}`;
  }

  return null;
}

function savePendingOAuth({ state, provider, redirectUri }) {
  try {
    window.localStorage.setItem(
      OAUTH_PENDING_KEY,
      JSON.stringify({ state, provider, redirectUri, createdAt: Date.now() }),
    );
  } catch {
    // Backend HMAC state verification still protects the flow if storage is restricted
  }
}

export function peekPendingOAuthState() {
  try {
    const raw = window.localStorage.getItem(OAUTH_PENDING_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed?.state || Date.now() - (parsed.createdAt || 0) > STATE_TTL_MS) {
      window.localStorage.removeItem(OAUTH_PENDING_KEY);
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function clearPendingOAuthState() {
  try {
    window.localStorage.removeItem(OAUTH_PENDING_KEY);
  } catch {
    // Ignore storage errors
  }
}

export async function startOAuthSignIn(provider, runtimeConfig = null) {
  const redirectUri = getActiveRedirectUri();
  let stateToken;
  let clientId;

  try {
    const minted = await createOAuthState(provider, redirectUri);
    stateToken = minted.state;
    clientId = minted.clientId;
  } catch (err) {
    const status = err?.response?.status;
    if (status === 503) {
      const isMs = provider === 'microsoft';
      const providerName = isMs ? 'Microsoft' : 'Google';
      const missing = isMs
        ? ['MICROSOFT_CLIENT_ID', 'MICROSOFT_CLIENT_SECRET']
        : runtimeConfig?.google?.missingBackendEnv || ['GOOGLE_CLIENT_ID', 'GOOGLE_CLIENT_SECRET'];
      return {
        ok: false,
        message: `${providerName} Sign-In cannot open because ${missing.join(' and ')} ${missing.length > 1 ? 'are' : 'is'} missing in TERRAQUANT_AI/backend/.env.`,
      };
    }
    return {
      ok: false,
      message: formatApiError(err, 'Could not initialize OAuth security state from the backend.'),
    };
  }

  const url = buildOAuthAuthorizationUrl(provider, stateToken, redirectUri, clientId, runtimeConfig);
  if (!url) {
    return {
      ok: false,
      message: `OAuth Client ID is not configured for ${provider}.`,
    };
  }

  savePendingOAuth({ state: stateToken, provider, redirectUri });

  // Open real centered popup window for Google Account Selection
  const w = 520;
  const h = 640;
  const left = Math.max(0, window.screenX + (window.outerWidth - w) / 2);
  const top = Math.max(0, window.screenY + (window.outerHeight - h) / 2);
  const popup = window.open(
    url,
    'terraquant_oauth_popup',
    `width=${w},height=${h},left=${left},top=${top},resizable=yes,scrollbars=yes`,
  );

  if (popup && !popup.closed) {
    popup.focus();
    return { ok: true, mode: 'popup', message: '' };
  }

  // Fallback to full-page redirect if popup blocker intercepted window.open
  window.location.assign(url);
  return { ok: true, mode: 'redirect', message: '' };
}
