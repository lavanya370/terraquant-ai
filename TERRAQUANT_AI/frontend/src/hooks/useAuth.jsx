import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { fetchAuthConfig, fetchAuthMe, logoutSession } from '../services/api.js';
import { authProviderStatus, startOAuthSignIn as startOAuthRaw } from '../services/auth.js';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [authConfig, setAuthConfig] = useState(null);

  useEffect(() => {
    let active = true;
    Promise.allSettled([fetchAuthMe(), fetchAuthConfig()]).then(([meRes, cfgRes]) => {
      if (!active) return;
      if (meRes.status === 'fulfilled' && meRes.value?.authenticated && meRes.value?.user) {
        setUser(meRes.value.user);
      } else {
        setUser(null);
      }
      if (cfgRes.status === 'fulfilled') {
        setAuthConfig(cfgRes.value);
      }
      setAuthLoading(false);
    });
    return () => {
      active = false;
    };
  }, []);

  const setAuthenticatedUser = useCallback((profile) => {
    setUser(profile || null);
  }, []);

  const startOAuthSignIn = useCallback(
    (provider) => startOAuthRaw(provider, authConfig),
    [authConfig],
  );

  const signOut = useCallback(async () => {
    try {
      await logoutSession();
    } catch {
      // Clear local state regardless of network blip
    }
    setUser(null);
  }, []);

  const providerStatus = useMemo(
    () => ({
      google: {
        ...authProviderStatus.google,
        configured: Boolean(authConfig?.google?.configured || authProviderStatus.google.configured),
      },
      microsoft: {
        ...authProviderStatus.microsoft,
        configured: Boolean(
          authConfig?.microsoft?.configured || authProviderStatus.microsoft.configured,
        ),
      },
      email: { ...authProviderStatus.email, configured: Boolean(authConfig?.email?.configured ?? true) },
    }),
    [authConfig],
  );

  const value = useMemo(
    () => ({
      user,
      isAuthenticated: Boolean(user),
      authLoading,
      authConfig,
      providerStatus,
      startOAuthSignIn,
      setAuthenticatedUser,
      signOut,
    }),
    [user, authLoading, authConfig, providerStatus, startOAuthSignIn, setAuthenticatedUser, signOut],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}
